<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const beforeAfterSliderMessages = {
		label: 'Before and after comparison',
		before: 'Before',
		after: 'After',
		valueText: '{value}% before'
	};

	export type BeforeAfterSliderMessages = typeof beforeAfterSliderMessages;

	export interface BeforeAfterSliderProps {
		/** Shown on the left of the divider, usually an image. */
		before: Snippet;
		/** Shown on the right of the divider, usually an image of the same size. */
		after: Snippet;
		/** Divider position as a percent of the width, 0 to 100 (`bind:value`). */
		value?: number;
		/** Starting position when uncontrolled. Default: 50 */
		defaultValue?: number;
		/** Called with the new position (percent) as the divider moves. */
		onValueChange?: (value: number) => void;
		/** Show the Before and After labels in the top corners. Default: true */
		showLabels?: boolean;
		/** Sweep the divider once when the slider first scrolls into view, to show it moves. Default: true */
		hint?: boolean;
		/** Lock the divider in place and skip the hint sweep. Default: false */
		disabled?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<BeforeAfterSliderMessages>;
		/** Size the frame here; it defaults to a 3:2 box at full width. */
		class?: string;
	}

	const clamp = (value: number) => Math.min(100, Math.max(0, value));
	// Two decimals keep a drag smooth on wide images without a noisy value.
	const round = (value: number) => Math.round(value * 100) / 100;
	// Movement before a touch counts as a horizontal drag rather than a scroll.
	const TOUCH_SLOP = 6;
	// Half the handle, so grabbing it keeps the grab point instead of jumping.
	const HANDLE_RADIUS = 20;
	// How far, in percent, the first-view hint sweeps each way, and how long.
	const HINT_REACH = 10;
	const HINT_DURATION = 1.6;
	// Divider speed (percent of the width per second) that reaches the full bend.
	const BEND_SPEED = 250;
	// How far the line's ends trail its middle at full bend, as a share of the height.
	const BEND_MAX = 0.12;
	// How far each chevron moves out from the center, in pixels.
	const CHEVRON_SPLIT = { rest: 0, hover: 1.5, drag: 3 };

	type Gesture = {
		id: number;
		left: number;
		width: number;
		startX: number;
		startY: number;
		/** Pointer distance from the divider when the handle was grabbed. */
		offset: number;
		/** False while a touch has not yet proved to be a horizontal drag. */
		active: boolean;
	};

	const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
</script>

<script lang="ts">
	import { ChevronLeft, ChevronRight } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE, SPRING_MOUSE, SPRING_PRESS } from '../../ease';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		before,
		after,
		value: valueProp = $bindable(),
		defaultValue = 50,
		onValueChange,
		showLabels = true,
		hint = true,
		disabled = false,
		labels,
		class: className
	}: BeforeAfterSliderProps = $props();

	const t = useMessages('beforeAfterSlider', beforeAfterSliderMessages, () => labels);
	const reduce = useReducedMotion();
	let internal = $state(untrack(() => clamp(defaultValue)));
	const controlled = $derived(valueProp !== undefined);
	const current = $derived(clamp(valueProp === undefined ? internal : valueProp));

	let dragging = $state(false);
	let hovered = $state(false);
	const hoverCapable = useHoverCapable();
	let frameEl = $state<HTMLDivElement | null>(null);
	let handleEl = $state<HTMLDivElement | null>(null);
	const inView = useInView(() => frameEl, { once: true, amount: 0.6 });
	let hintState: 'pending' | 'done' = untrack(() => (hint ? 'pending' : 'done'));
	let glideNext = false;
	let gesture: Gesture | null = null;

	const posSpring = new Spring(untrack(() => current), {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	let hintPos = $state<number | null>(null);
	let hintRaf = 0;

	const position = $derived(hintPos ?? posSpring.current);

	// The next position change glides (a click or a key) instead of following
	// the pointer exactly.
	$effect(() => {
		void current;
		if (reduce.current || !glideNext) {
			if (reduce.current) void posSpring.set(current, { instant: true });
			else posSpring.target = current;
			return;
		}
		glideNext = false;
		posSpring.target = current;
	});

	// Frame size for the curved cut (layout px).
	let frameW = $state(0);
	let frameH = $state(0);
	$effect(() => {
		const frame = frameEl;
		if (!frame) return;
		const measure = () => {
			frameW = frame.offsetWidth;
			frameH = frame.offsetHeight;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(frame);
		return () => observer.disconnect();
	});

	// The hint moves only the picture, never the value.
	$effect(() => {
		if (!inView.current || reduce.current || disabled || hintState !== 'pending') return;
		const from = clamp(current);
		const right = Math.min(100, from + HINT_REACH);
		const left = Math.max(0, from - HINT_REACH);
		const stops = [from, right, left, from];
		const start = performance.now() + 250;
		let cancelled = false;
		const loop = (now: number) => {
			if (cancelled) return;
			const elapsed = (now - start) / 1000;
			if (elapsed < 0) {
				hintRaf = requestAnimationFrame(loop);
				return;
			}
			const p = Math.min(1, elapsed / HINT_DURATION);
			const seg = Math.min(2, Math.floor(p * 3));
			const local = easeInOut(p * 3 - seg);
			hintPos = stops[seg] + (stops[seg + 1] - stops[seg]) * local;
			if (p < 1) hintRaf = requestAnimationFrame(loop);
			else {
				hintPos = null;
				hintState = 'done';
			}
		};
		hintRaf = requestAnimationFrame(loop);
		return () => {
			cancelled = true;
			cancelAnimationFrame(hintRaf);
			hintPos = null;
		};
	});

	function stopHint() {
		hintState = 'done';
		cancelAnimationFrame(hintRaf);
		hintPos = null;
	}

	function commit(next: number, smooth: boolean) {
		const clean = round(clamp(next));
		if (clean === current) return;
		glideNext = smooth;
		if (!controlled) internal = clean;
		else valueProp = clean;
		onValueChange?.(clean);
	}

	// Bend: velocity of the smoothed position drives a springy rope curve.
	const bendSpring = new Spring(0, {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	});
	let prevPos = untrack(() => position);
	let prevAt = performance.now();
	$effect(() => {
		const now = performance.now();
		const dt = Math.max(1, now - prevAt);
		const velocity = ((position - prevPos) / dt) * 1000;
		prevPos = position;
		prevAt = now;
		const pull = Math.min(1, Math.max(-1, velocity / BEND_SPEED));
		bendSpring.target = reduce.current ? 0 : pull;
		const decay = setTimeout(() => (bendSpring.target = 0), 80);
		return () => clearTimeout(decay);
	});
	const bend = $derived(reduce.current ? 0 : bendSpring.current);

	const clipPath = $derived.by(() => {
		const p = position;
		if (!frameW || !frameH) return `inset(0 ${100 - p}% 0 0)`;
		const middle = (p / 100) * frameW;
		const trail = bend * BEND_MAX * frameH;
		// clip-path, not a resize: the before layer keeps its full size, so the
		// two layers stay aligned pixel for pixel at every position.
		return `path("M0 0 L${middle - trail} 0 Q${middle + trail} ${frameH / 2} ${middle - trail} ${frameH} L0 ${frameH} Z")`;
	});
	const lineD = $derived.by(() => {
		const trail = frameW ? ((bend * BEND_MAX * frameH) / frameW) * 100 : 0;
		return `M${position - trail} 0 Q${position + trail} 50 ${position - trail} 100`;
	});
	const beforeOpacity = $derived(Math.min(1, Math.max(0, (position - 8) / 14)));
	const afterOpacity = $derived(Math.min(1, Math.max(0, (92 - position) / 14)));

	const fromPointer = (active: Gesture, clientX: number) =>
		((clientX - active.left - active.offset) / active.width) * 100;

	function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }, active: Gesture) {
		active.active = true;
		dragging = true;
		capturePointer(event.currentTarget, event.pointerId);
		handleEl?.focus({ preventScroll: true });
	}

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		if (disabled || event.button !== 0 || gesture) return;
		stopHint();
		const rect = event.currentTarget.getBoundingClientRect();
		if (!rect.width) return;
		const dividerPx = (position / 100) * rect.width;
		const pointerPx = event.clientX - rect.left;
		const onHandle = Math.abs(pointerPx - dividerPx) <= HANDLE_RADIUS;
		const active: Gesture = {
			id: event.pointerId,
			left: rect.left,
			width: rect.width,
			startX: event.clientX,
			startY: event.clientY,
			offset: onHandle ? pointerPx - dividerPx : 0,
			active: false
		};
		gesture = active;
		// A touch waits to see which way it moves; a mouse or pen drags at once.
		if (event.pointerType === 'touch') return;
		event.preventDefault();
		startDrag(event, active);
		if (!onHandle) commit(fromPointer(active, event.clientX), true);
	}

	function onPointerMove(event: PointerEvent) {
		const active = gesture;
		if (!active || active.id !== event.pointerId || disabled) return;
		if (!active.active) {
			const dx = Math.abs(event.clientX - active.startX);
			const dy = Math.abs(event.clientY - active.startY);
			if (dx < TOUCH_SLOP && dy < TOUCH_SLOP) return;
			// A mostly vertical swipe belongs to the page.
			if (dy >= dx) {
				gesture = null;
				return;
			}
			startDrag(event as never, active);
		}
		commit(fromPointer(active, event.clientX), false);
	}

	function endGesture(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const active = gesture;
		if (!active || active.id !== event.pointerId) return;
		gesture = null;
		// A tap that never became a drag glides the divider to the tap.
		if (!active.active && event.type === 'pointerup' && !disabled) {
			commit(fromPointer(active, event.clientX), true);
		}
		dragging = false;
		releasePointer(event.currentTarget, event.pointerId);
	}

	function onKeyDown(event: KeyboardEvent) {
		if (disabled) return;
		const step = event.shiftKey ? 10 : 1;
		const next =
			{
				ArrowRight: current + step,
				ArrowUp: current + step,
				ArrowLeft: current - step,
				ArrowDown: current - step,
				PageUp: current + 10,
				PageDown: current - 10,
				Home: 0,
				End: 100
			}[event.key] ?? undefined;
		if (next === undefined) return;
		event.preventDefault();
		stopHint();
		commit(next, true);
	}

	const chip =
		'pointer-events-none absolute top-3 rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm';
	const chevronSplit = $derived(
		reduce.current ? 0 : CHEVRON_SPLIT[dragging ? 'drag' : hovered ? 'hover' : 'rest']
	);
	const handleScaleSpring = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		handleScaleSpring.target = reduce.current ? 1 : dragging ? 1.08 : hovered ? 1.04 : 1;
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={frameEl}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={endGesture}
	onpointercancel={endGesture}
	onlostpointercapture={(event) => {
		// A touch is implicitly captured by the child it landed on; taking
		// capture for the frame makes that child lose it, and the event bubbles
		// here. Only the frame's own capture ends the drag.
		if (event.target === event.currentTarget) endGesture(event);
	}}
	ondragstart={(event) => event.preventDefault()}
	class={cn(
		'relative isolate aspect-[3/2] w-full touch-pan-y overflow-hidden rounded-2xl bg-muted',
		TOUCH_GESTURE_CLASS,
		disabled ? 'opacity-60' : dragging ? 'cursor-grabbing' : 'cursor-ew-resize',
		className
	)}
>
	<div class="absolute inset-0">{@render after()}</div>
	<div class="absolute inset-0" style="clip-path: {clipPath};">
		{@render before()}
	</div>

	{#if showLabels}
		<div aria-hidden="true">
			<span class={cn(chip, 'left-3')} style="opacity: {beforeOpacity};">{t('before')}</span>
			<span class={cn(chip, 'right-3')} style="opacity: {afterOpacity};">{t('after')}</span>
		</div>
	{/if}

	<!-- The stroke stays its pixel width however the box is stretched. -->
	<svg
		aria-hidden="true"
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
	>
		<path
			d={lineD}
			fill="none"
			stroke="rgb(0 0 0 / 0.14)"
			stroke-linecap="square"
			vector-effect="non-scaling-stroke"
			stroke-width={dragging && !reduce.current ? 5.5 : 4}
			style="transition: stroke-width 120ms cubic-bezier(0.16, 1, 0.3, 1);"
		/>
		<path
			d={lineD}
			fill="none"
			stroke="white"
			stroke-linecap="square"
			vector-effect="non-scaling-stroke"
			stroke-width={dragging && !reduce.current ? 3.5 : 2}
			style="transition: stroke-width 120ms cubic-bezier(0.16, 1, 0.3, 1);"
		/>
	</svg>

	<!-- Full width so a percent translate moves the handle by a percent of the frame. -->
	<div
		class="pointer-events-none absolute inset-0"
		style="transform: translateX({position}%);"
	>
		<div class="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2">
			<div
				bind:this={handleEl}
				role="slider"
				tabindex={disabled ? -1 : 0}
				aria-label={t('label')}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(current)}
				aria-valuetext={t('valueText', { value: Math.round(current) })}
				aria-orientation="horizontal"
				aria-disabled={disabled || undefined}
				onkeydown={onKeyDown}
				onpointerenter={(event) => {
					if (hoverCapable.current && event.pointerType !== 'touch') hovered = true;
				}}
				onpointerleave={() => (hovered = false)}
				class="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_0_0_1px_rgb(0_0_0/0.12)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-black/20"
				style="transform: scale({handleScaleSpring.current});"
			>
				<!-- The chevrons part as the handle is hovered and grabbed. -->
				<span
					aria-hidden="true"
					class="flex -mr-1"
					style="transform: translateX({-chevronSplit}px); transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);"
				>
					<ChevronLeft class="size-3.5" strokeWidth={2.5} />
				</span>
				<span
					aria-hidden="true"
					class="flex -ml-1"
					style="transform: translateX({chevronSplit}px); transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);"
				>
					<ChevronRight class="size-3.5" strokeWidth={2.5} />
				</span>
			</div>
		</div>
	</div>
</div>
