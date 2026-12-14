<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const arcPickerMessages = {
		label: 'Choose an option',
		instructionsHorizontal:
			'Drag horizontally or scroll to choose. Use arrow keys to move, Home and End to jump.',
		instructionsVertical:
			'Drag vertically or scroll to choose. Use arrow keys to move, Home and End to jump.',
		empty: 'No options'
	};

	export type ArcPickerMessages = typeof arcPickerMessages;

	export type ArcPickerOption = {
		/** Value handed to `onValueChange` and the hidden form input. */
		value: string;
		/** Text shown on the arc. */
		label: string;
		/** Dims the option and keeps it out of selection and keyboard travel. */
		disabled?: boolean;
	};

	export type ArcPickerSide = 'top' | 'bottom' | 'left' | 'right';

	export interface ArcPickerProps {
		/** Choices to offer, in order. */
		options: readonly ArcPickerOption[];
		/** The selected value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. */
		defaultValue?: string;
		/** Called for each enabled choice crossed during scrolling, dragging and momentum. */
		onValueChange?: (value: string) => void;
		/** The side the arc bows toward. Top and bottom scroll horizontally. Default: "right" */
		side?: ArcPickerSide;
		/** Radius in pixels. Larger radii make a gentler curve. Default: 280 */
		radius?: number;
		/** Minimum spacing along the arc. Horizontal sides also make room for label widths. Default: 48 */
		itemHeight?: number;
		/** Options visible through the window. Default: 7 */
		visibleCount?: number;
		/** Blocks dragging, scrolling and keys, and dims the picker. Default: false */
		disabled?: boolean;
		/** Name of a hidden input carrying the selected value, for forms. */
		name?: string;
		/** Override any built-in string. */
		labels?: Partial<ArcPickerMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Accessible name for the radiogroup. */
		'aria-label'?: string;
		/** Ids of elements describing the picker, joined after the built-in instructions. */
		'aria-describedby'?: string;
	}

	// A short velocity projection lets a flick coast through several detents
	// before the shared layout spring settles it, without a long free-running loop.
	const COAST_SECONDS = 0.18;
	const WHEEL_SETTLE_MS = 120;
	// Reserve room for the glyphs and their small outward movement without
	// animating padding or changing any label's measured width.
	const BRACKET_SPACE = 24;
	const BRACKET_GAP = 4;
	const BRACKET_EXPANSION = 6;
	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, value));

	function firstEnabled(options: readonly ArcPickerOption[]) {
		return options.find((option) => !option.disabled)?.value;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_GLIDE, SPRING_LAYOUT } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer } from '../../touch';
	import { cn } from '../../utils';
	import ArcOption from './arc-picker/option.svelte';

	let {
		options,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		side = 'right',
		radius = 280,
		itemHeight = 48,
		visibleCount = 7,
		disabled = false,
		name,
		labels,
		class: className,
		'aria-label': ariaLabel,
		'aria-describedby': describedBy
	}: ArcPickerProps = $props();

	const t = useMessages('arcPicker', arcPickerMessages, () => labels);
	const label = $derived(ariaLabel ?? t('label'));
	const reduceHook = useReducedMotion();
	const reduced = $derived(reduceHook.current);
	const horizontal = $derived(side === 'top' || side === 'bottom');
	const instructionsId = untrack(() => `beui-arc-picker-${Math.random().toString(36).slice(2, 10)}`);

	let internalValue = $state<string | undefined>(
		untrack(() => defaultValue ?? firstEnabled(options))
	);
	const controlled = $derived(valueProp !== undefined);
	const candidate = $derived(controlled ? valueProp : internalValue);
	// Resolve identity in the same commit as changed options. A removed choice
	// cannot reappear later and silently restore an abandoned selection.
	const selectedValue = $derived.by(() => {
		return options.some((option) => option.value === candidate && !option.disabled)
			? candidate
			: firstEnabled(options);
	});
	const selectedIndex = $derived(
		Math.max(
			0,
			options.findIndex((option) => option.value === selectedValue)
		)
	);

	$effect(() => {
		if (!controlled && internalValue !== selectedValue) internalValue = selectedValue;
	});

	const safeRadius = $derived(Math.max(120, Number.isFinite(radius) ? radius : 280));
	const rowHeight = $derived(Math.max(32, Number.isFinite(itemHeight) ? itemHeight : 48));
	const count = $derived(
		Math.max(3, Number.isFinite(visibleCount) ? Math.floor(visibleCount) : 7)
	);

	let rootEl = $state<HTMLDivElement | null>(null);
	const buttons = new Map<string, HTMLButtonElement>();
	let measurements = $state({ width: 0, labelWidth: 0 });
	const optionsKey = $derived(JSON.stringify(options.map((option) => [option.value, !!option.disabled])));
	const labelsKey = $derived(JSON.stringify(options.map((option) => option.label)));
	// Minimum spacing along the arc. Horizontal sides also make room for label widths.
	const spacing = $derived(
		horizontal
			? Math.max(rowHeight, measurements.labelWidth + BRACKET_SPACE * 2)
			: rowHeight
	);
	const verticalInset = $derived(
		Math.max(
			BRACKET_SPACE,
			Math.min(
				measurements.width * 0.42,
				measurements.width - measurements.labelWidth - BRACKET_SPACE
			)
		)
	);
	const verticalAnchor = $derived(
		measurements.width
			? side === 'left'
				? measurements.width - verticalInset
				: verticalInset
			: side === 'left'
				? '58%'
				: '42%'
	);
	const curveRadius = $derived(
		horizontal ? Math.max(safeRadius, spacing * 2) : safeRadius
	);
	const shownCount = $derived(
		horizontal
			? Math.min(count, Math.max(1, (measurements.width || count * spacing) / spacing))
			: count
	);
	const horizontalHeight = $derived(
		Math.ceil(
			Math.max(
				rowHeight * 2,
				curveRadius *
					(1 -
						Math.cos(Math.min(1.35, (shownCount * spacing) / (2 * curveRadius)))) +
					rowHeight +
					24
			)
		)
	);

	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const glideOpts = {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	};

	const initialSelection = untrack(() => {
		const initialCandidate = valueProp === undefined ? internalValue : valueProp;
		const valid = options.some(
			(option) => option.value === initialCandidate && !option.disabled
		)
			? initialCandidate
			: firstEnabled(options);
		return {
			value: valid,
			index: Math.max(
				0,
				options.findIndex((option) => option.value === valid)
			)
		};
	});
	const positionSpring = new Spring(initialSelection.index, layoutOpts);
	const expansionSpring = new Spring(0, glideOpts);
	const frameWidthSpring = new Spring(0, layoutOpts);

	let frameMeasured = false;
	let frameTargetWidth = 0;
	let requestedValue: string | undefined = initialSelection.value;
	let tracking = false;
	let instantFlag = false;
	let wheelTimer: ReturnType<typeof setTimeout> | null = null;
	let wheelTarget: number | null = null;
	let reconcileFrame = 0;
	let settleToken = 0;
	let suppressClick = false;
	let focusWithin = false;

	type DragState = {
		id: number;
		coordinate: number;
		position: number;
		lastCoordinate: number;
		time: number;
		velocity: number;
		moved: boolean;
	};
	let dragRef: DragState | null = null;

	const configuration = $derived(
		JSON.stringify([optionsKey, side, spacing, disabled, !!reduced])
	);
	let previousConfiguration = untrack(() => configuration);

	function setActivity(value: number) {
		if (reduced) void expansionSpring.set(value, { instant: true });
		else expansionSpring.target = value;
	}

	function measureFrame() {
		const width = buttons.get(untrack(() => selectedValue) ?? '')?.offsetWidth ?? 0;
		frameTargetWidth = width;
		// The first measurement and keyboard changes are immediate. Pointer
		// selections retarget the same two glyphs, preserving spring velocity.
		if (!frameMeasured || instantFlag || untrack(() => reduced)) {
			void frameWidthSpring.set(width, { instant: true });
		} else {
			frameWidthSpring.target = width;
		}
		frameMeasured = true;
	}

	function stop() {
		settleToken++;
		void positionSpring.set(positionSpring.current, { instant: true });
		if (wheelTimer) clearTimeout(wheelTimer);
		wheelTimer = null;
		wheelTarget = null;
		cancelAnimationFrame(reconcileFrame);
		tracking = false;
		setActivity(0);
		const pointer = dragRef;
		dragRef = null;
		if (pointer && rootEl?.hasPointerCapture(pointer.id)) {
			releasePointer(rootEl, pointer.id);
		}
	}

	function settle(index: number, immediate = false) {
		const token = ++settleToken;
		const complete = () => {
			if (token !== settleToken) return;
			tracking = false;
			wheelTarget = null;
			setActivity(0);
		};
		if (immediate || reduced) {
			void positionSpring.set(index, { instant: true });
			complete();
		} else {
			void positionSpring.set(index).then(complete);
		}
	}

	function publish(index: number, keyboard = false) {
		const option = options[index];
		if (!option || option.disabled || disabled) return;
		if (option.value === requestedValue) return;
		const wasControlled = valueProp !== undefined;
		requestedValue = option.value;
		if (!wasControlled) internalValue = option.value;
		else valueProp = option.value;
		onValueChange?.(option.value);
		if (!wasControlled) return;
		cancelAnimationFrame(reconcileFrame);
		// Give the consumer a full frame to commit the update before checking
		// for rejection. A same-frame RAF can run before that commit and cancel
		// an accepted gesture, especially when a detent is crossed inside a RAF.
		reconcileFrame = requestAnimationFrame(() => {
			reconcileFrame = requestAnimationFrame(() => {
				if (requestedValue !== option.value) return;
				const current = untrack(() => selectedValue);
				if (current === option.value) return;
				stop();
				requestedValue = current;
				settle(untrack(() => selectedIndex), keyboard);
				if ((keyboard || focusWithin) && current !== undefined) {
					buttons.get(current)?.focus({ preventScroll: true });
				}
			});
		});
	}

	function select(index: number, keyboard = false) {
		const option = options[index];
		if (!option || option.disabled || disabled) return;
		stop();
		instantFlag = keyboard;
		if (keyboard) {
			void expansionSpring.set(0, { instant: true });
			void frameWidthSpring.set(frameTargetWidth, { instant: true });
		}
		publish(index, keyboard);
		settle(index, keyboard);
		if (keyboard) buttons.get(option.value)?.focus({ preventScroll: true });
	}

	function nearestEnabled(at: number) {
		let nearest = -1;
		let distance = Infinity;
		options.forEach((option, index) => {
			if (!option.disabled && Math.abs(index - at) < distance) {
				nearest = index;
				distance = Math.abs(index - at);
			}
		});
		return nearest;
	}

	$effect(() => {
		return () => {
		if (wheelTimer) clearTimeout(wheelTimer);
		cancelAnimationFrame(reconcileFrame);
		};
	});

	// Observe untransformed sizes: animated bounds would change the spacing
	// every frame. Font loading and responsive text sizes still trigger this.
	$effect(() => {
		void optionsKey;
		void labelsKey;
		const element = rootEl;
		if (!element) return;
		const measure = () => {
			const width = element.clientWidth;
			const labelWidth = Math.max(
				0,
				...Array.from(buttons.values(), (button) => button.offsetWidth)
			);
			const previous = untrack(() => measurements);
			if (previous.width !== width || previous.labelWidth !== labelWidth) {
				measurements = { width, labelWidth };
			}
			// A font or truncated label can resize while the largest label stays
			// the same width. Update the frame even when no new measure is needed.
			untrack(() => measureFrame());
		};
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		for (const button of buttons.values()) observer.observe(button);
		measure();
		return () => observer.disconnect();
	});

	$effect(() => {
		void selectedValue;
		void reduced;
		untrack(() => measureFrame());
	});

	// Publish each enabled choice crossed while a gesture owns the position.
	$effect(() => {
		const at = positionSpring.current;
		if (!tracking || disabled) return;
		const next = nearestEnabled(at);
		if (next < 0) return;
		const previous = options.findIndex((option) => option.value === requestedValue);
		const step = next > previous ? 1 : -1;
		if (previous < 0 || previous === next) publish(next);
		else
			for (
				let index = previous + step;
				step > 0 ? index <= next : index >= next;
				index += step
			)
				publish(index);
	});

	$effect(() => {
		const current = selectedValue;
		const index = selectedIndex;
		const cfg = configuration;
		const dis = disabled;
		const red = reduced;
		const changed = previousConfiguration !== cfg;
		previousConfiguration = cfg;
		// An accepted live selection must not cancel the gesture or snap its
		// floating position. External changes still own the control immediately.
		if (changed || !tracking || current !== requestedValue) {
			// untrack: stop() reads the spring's current value, and subscribing
			// this effect to it would freeze every settle it starts.
			untrack(() => {
				stop();
				requestedValue = current;
				settle(index, instantFlag || dis || red);
			});
		}
		if (changed) {
			suppressClick = false;
		}
		instantFlag = false;
		if (focusWithin && current !== undefined && !dis) {
			buttons.get(current)?.focus({ preventScroll: true });
		}
	});

	// Wheel input needs a non-passive listener so the page keeps its scroll at
	// the ends of the arc.
	$effect(() => {
		const element = rootEl;
		if (!element) return;
		const wheel = (event: WheelEvent) => {
			if (
				disabled ||
				event.ctrlKey ||
				dragRef?.moved ||
				!options.some((option) => !option.disabled)
			)
				return;
			const useX = Math.abs(event.deltaX) > Math.abs(event.deltaY);
			if (!horizontal && useX) return;
			const delta =
				(horizontal && useX ? event.deltaX : event.deltaY) *
				(event.deltaMode === 1
					? 16
					: event.deltaMode === 2
						? horizontal
							? element.clientWidth
							: element.clientHeight
						: 1);
			if (!delta) return;
			const enabled = options
				.map((option, index) => ({ option, index }))
				.filter(({ option }) => !option.disabled);
			const first = enabled[0]?.index ?? 0;
			const last = enabled[enabled.length - 1]?.index ?? first;
			const from = wheelTarget ?? positionSpring.current;
			// At an end, release wheel events back to the page's own scroll.
			if ((from <= first && delta < 0) || (from >= last && delta > 0)) return;
			event.preventDefault();
			if (wheelTimer) clearTimeout(wheelTimer);
			if (reduced) {
				const at = enabled.findIndex(({ option }) => option.value === requestedValue);
				const next = enabled[clamp(at + Math.sign(delta), 0, enabled.length - 1)];
				if (next) select(next.index, true);
			} else {
				if (wheelTarget === null) {
					settleToken++;
					void positionSpring.set(positionSpring.current, { instant: true });
				}
				instantFlag = false;
				tracking = true;
				setActivity(1);
				const next = clamp(from + delta / spacing, first, last);
				// Wheel deltas already contain trackpad momentum. Follow them directly.
				wheelTarget = next;
				void positionSpring.set(next, { instant: true });
				wheelTimer = setTimeout(() => {
					wheelTimer = null;
					wheelTarget = null;
					settle(nearestEnabled(next));
				}, WHEEL_SETTLE_MS);
			}
		};
		element.addEventListener('wheel', wheel, { passive: false });
		return () => {
			element.removeEventListener('wheel', wheel);
			stop();
		};
	});

	function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLDivElement }) {
		if (disabled) return;
		const enabled = options
			.map((option, index) => ({ option, index }))
			.filter(({ option }) => !option.disabled);
		if (!enabled.length) return;
		const at = Math.max(
			0,
			enabled.findIndex(({ option }) => option.value === requestedValue)
		);
		let next: number;
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowRight':
				next = at + (event.shiftKey ? 5 : 1);
				break;
			case 'ArrowUp':
			case 'ArrowLeft':
				next = at - (event.shiftKey ? 5 : 1);
				break;
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = enabled.length - 1;
				break;
			case 'PageDown':
				next = at + 5;
				break;
			case 'PageUp':
				next = at - 5;
				break;
			default:
				return;
		}
		event.preventDefault();
		const option = enabled[clamp(next, 0, enabled.length - 1)];
		if (option) select(option.index, true);
	}

	function release(event: PointerEvent & { currentTarget: HTMLDivElement }, cancelled: boolean) {
		const current = dragRef;
		if (!current || current.id !== event.pointerId) return;
		dragRef = null;
		releasePointer(event.currentTarget, event.pointerId);
		if (!current.moved) return;
		suppressClick = true;
		if (cancelled) {
			tracking = false;
			setActivity(0);
			settle(selectedIndex);
		} else {
			const velocity =
				performance.now() - current.time > 100 ? 0 : current.velocity;
			settle(
				nearestEnabled(
					positionSpring.current + (reduced ? 0 : velocity * COAST_SECONDS)
				)
			);
		}
	}

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		if (
			disabled ||
			selectedValue === undefined ||
			event.button !== 0 ||
			!event.isPrimary
		)
			return;
		stop();
		suppressClick = false;
		const coordinate = horizontal ? event.clientX : event.clientY;
		dragRef = {
			id: event.pointerId,
			coordinate,
			position: positionSpring.current,
			lastCoordinate: coordinate,
			time: performance.now(),
			velocity: 0,
			moved: false
		};
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const current = dragRef;
		if (!current || current.id !== event.pointerId) return;
		const coordinate = horizontal ? event.clientX : event.clientY;
		const delta = coordinate - current.coordinate;
		if (!current.moved && Math.abs(delta) < 6) return;
		current.moved = true;
		tracking = true;
		instantFlag = false;
		setActivity(reduced ? 0 : 1);
		if (rootEl && !rootEl.hasPointerCapture(event.pointerId)) {
			capturePointer(rootEl, event.pointerId);
		}
		const now = performance.now();
		const elapsed = Math.max(8, now - current.time);
		current.velocity =
			current.velocity * 0.35 +
			((current.lastCoordinate - coordinate) / spacing / elapsed) * 1000 * 0.65;
		current.lastCoordinate = coordinate;
		current.time = now;
		const next = clamp(
			current.position - delta / spacing,
			0,
			Math.max(0, options.length - 1)
		);
		void positionSpring.set(reduced ? Math.round(next) : next, { instant: true });
	}

	// The selection frame brackets: they sit a gap beyond the selected label's
	// edges and breathe outward while a gesture is active.
	const frameLeading = $derived.by(() => {
		const size = frameWidthSpring.current;
		const amount = clamp(expansionSpring.current, 0, 1);
		const extent = horizontal ? size / 2 : side === 'left' ? size : 0;
		const gap = BRACKET_GAP + amount * BRACKET_EXPANSION;
		return `translate3d(${-extent - gap}px, -50%, 0) scaleY(${1 - amount * 0.08})`;
	});
	const frameTrailing = $derived.by(() => {
		const size = frameWidthSpring.current;
		const amount = clamp(expansionSpring.current, 0, 1);
		const extent = horizontal ? size / 2 : side === 'right' ? size : 0;
		const gap = BRACKET_GAP + amount * BRACKET_EXPANSION;
		return `translate3d(${extent + gap}px, -50%, 0) scaleY(${1 - amount * 0.08})`;
	});
	const frameOpacity = $derived(frameWidthSpring.current > 0 ? 0.85 : 0);
	const frameAnchorLeft = $derived(
		horizontal ? '50%' : typeof verticalAnchor === 'number' ? `${verticalAnchor}px` : verticalAnchor
	);
	const describedByText = $derived(
		[describedBy, instructionsId].filter(Boolean).join(' ')
	);
</script>

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	bind:this={rootEl}
	role="radiogroup"
	aria-label={label}
	aria-describedby={describedByText}
	aria-disabled={disabled || undefined}
	aria-orientation={horizontal ? 'horizontal' : 'vertical'}
	data-slot="arc-picker"
	data-side={side}
	class={cn(
		'relative w-full min-w-0 cursor-grab select-none overflow-hidden active:cursor-grabbing',
		disabled && 'cursor-default opacity-50',
		className
	)}
	style="touch-action: {horizontal
		? 'pan-y pinch-zoom'
		: 'pan-x pinch-zoom'}; height: {horizontal
		? horizontalHeight
		: count * rowHeight}px; mask-image: linear-gradient(to {horizontal
		? 'right'
		: 'bottom'}, transparent, black 12%, black 88%, transparent);"
	onkeydown={onKeyDown}
	onfocusin={() => {
		focusWithin = true;
	}}
	onfocusout={(event) => {
		if (event.relatedTarget && !rootEl?.contains(event.relatedTarget as Node))
			focusWithin = false;
	}}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={(event) => release(event, false)}
	onpointercancel={(event) => release(event, true)}
	onlostpointercapture={(event) => release(event, true)}
	onclickcapture={(event) => {
		if (suppressClick && event.detail > 0) {
			event.preventDefault();
			event.stopPropagation();
			suppressClick = false;
		}
	}}
>
	<span id={instructionsId} class="sr-only">
		{t(horizontal ? 'instructionsHorizontal' : 'instructionsVertical')}
	</span>
	{#if name}
		<input type="hidden" {name} value={selectedValue ?? ''} {disabled} />
	{/if}
	{#each options as option, index (option.value)}
		<ArcOption
			{option}
			{index}
			position={positionSpring}
			{verticalAnchor}
			radius={curveRadius}
			itemHeight={spacing}
			visibleCount={shownCount}
			{side}
			selected={option.value === selectedValue}
			{disabled}
			setRef={(element) => {
				if (element) buttons.set(option.value, element);
				else buttons.delete(option.value);
			}}
			onSelect={() => select(index)}
		/>
	{/each}
	<div
		aria-hidden="true"
		data-slot="arc-picker-selection-frame"
		class="pointer-events-none absolute h-0 w-0 text-2xl font-light text-primary"
		style="top: {horizontal ? (side === 'top' ? '36px' : 'calc(100% - 36px)') : '50%'}; left: {frameAnchorLeft}; visibility: {selectedValue !==
		undefined
			? 'visible'
			: 'hidden'};"
	>
		<span
			data-slot="arc-picker-bracket"
			data-edge="leading"
			class="absolute right-0"
			style="transform: {frameLeading}; opacity: {frameOpacity};"
		>
			[
		</span>
		<span
			data-slot="arc-picker-bracket"
			data-edge="trailing"
			class="absolute left-0"
			style="transform: {frameTrailing}; opacity: {frameOpacity};"
		>
			]
		</span>
	</div>
	{#if !options.length}
		<span
			class="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
		>
			{t('empty')}
		</span>
	{/if}
</div>
