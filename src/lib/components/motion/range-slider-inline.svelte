<script lang="ts" module>
	export interface InlineSliderProps {
		/** The current value (`bind:value`). */
		value?: number;
		/** The initial value when uncontrolled. Default: 0 */
		defaultValue?: number;
		/** Called with the snapped value whenever a drag or key press changes it. */
		onValueChange?: (value: number) => void;
		/** Lowest value on the track. Default: 0 */
		min?: number;
		/** Highest value on the track. Default: 100 */
		max?: number;
		/** Rounds snap-stop values. While dragging, the readout keeps this step's decimal precision. Default: 1 */
		step?: number;
		/** Ignores pointer and keyboard input. Default: false */
		disabled?: boolean;
		/** Accessible name for the slider handle. */
		'aria-label'?: string;
		/** Announced instead of the raw number. */
		formatValueText?: (value: number) => string;
		/** Play a tiny tick per step. Off by default. */
		sound?: boolean;
		/** Compact label inside the left edge of the track. */
		label: string;
		/** Formats the inline value without changing its precision. Default: String */
		format?: (value: number) => string;
		/** Show markers for the ten evenly spaced snap stops, except where they overlap inline text. Default: true */
		showTicks?: boolean;
		/** Classes merged onto the track element. */
		class?: string;
	}

	const STOP_COUNT = 10;
	const HANDLE_START = 8;
	const HANDLE_END_INSET = 12;
	const TEXT_INSET = 20;

	type Stop = { value: number; x: number };

	function mapBetweenStops(stops: Stop[], point: number, from: keyof Stop, to: keyof Stop) {
		const upperIndex = stops.findIndex((stop) => stop[from] >= point);
		const upper = stops[upperIndex < 0 ? stops.length - 1 : upperIndex];
		const lower = stops[Math.max(0, upperIndex - 1)];
		if (lower[from] === upper[from]) return upper[to];
		return (
			lower[to] +
			((point - lower[from]) / (upper[from] - lower[from])) * (upper[to] - lower[to])
		);
	}

	function nearestStop(stops: Stop[], x: number) {
		return stops.reduce((nearest, stop) =>
			Math.abs(stop.x - x) < Math.abs(nearest.x - x) ? stop : nearest
		);
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE } from '../../ease';
	import { snapSliderValue, useSlider } from '../../hooks/use-slider.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		label,
		format = String,
		showTicks = true,
		class: className,
		value = $bindable(),
		defaultValue,
		onValueChange,
		min = 0,
		max = 100,
		step: stepProp,
		disabled = false,
		'aria-label': ariaLabel,
		formatValueText,
		sound = false
	}: InlineSliderProps = $props();

	const reduce = useReducedMotion();
	const step = $derived(stepProp && stepProp > 0 ? stepProp : 1);
	const precision = $derived(
		step.toFixed(6).replace(/0+$/, '').split('.')[1]?.length ?? 0
	);

	let trackEl = $state<HTMLDivElement | null>(null);
	let handleEl = $state<HTMLElement | null>(null);
	let labelEl = $state<HTMLElement | null>(null);
	let readoutEl = $state<HTMLElement | null>(null);

	if (value === undefined) value = untrack(() => defaultValue ?? min);

	const slider = useSlider(untrack(() => ({
		value: () => value ?? min,
		setValue: (next) => (value = next),
		onValueChange,
		min: () => min,
		max: () => max,
		step: () => 10 ** -precision,
		disabled: () => disabled,
		sound: () => sound,
		trackEl: () => trackEl,
		handleEl: () => handleEl
	})));

	let geometry = $state({ width: 292, labelWidth: 22, readoutWidth: 24 });
	let dragging = $state(false);
	let dragFrame: number | null = null;
	let pendingDragValue: number | null = null;
	let gesture: { id: number; left: number; offset: number; x: number } | null = null;

	$effect(() => {
		const track = trackEl;
		if (!track || !labelEl || !readoutEl) return;
		const labelNode = labelEl;
		const readoutNode = readoutEl;
		const measure = () => {
			const width = track.getBoundingClientRect().width;
			if (!width) return;
			geometry = {
				width,
				labelWidth: labelNode.getBoundingClientRect().width,
				readoutWidth: readoutNode.getBoundingClientRect().width
			};
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(track);
		observer.observe(labelEl);
		observer.observe(readoutEl);
		return () => observer.disconnect();
	});

	// Each stop owns both a value and a physical position. Text only affects
	// whether a marker is painted, never whether its stop stays interactive.
	const endX = $derived(Math.max(HANDLE_START, geometry.width - HANDLE_END_INSET));
	const stops = $derived.by(() => {
		const values = [
			...new Set(
				Array.from({ length: STOP_COUNT }, (_, index) =>
					snapSliderValue(
						slider.min + (index / (STOP_COUNT - 1)) * (slider.max - slider.min),
						slider.min,
						slider.max,
						step
					)
				)
			)
		];
		return values.map((value, index) => ({
			value,
			x:
				values.length === 1
					? HANDLE_START
					: HANDLE_START + (index / (values.length - 1)) * (endX - HANDLE_START)
		}));
	});
	const restingX = $derived(mapBetweenStops(stops, slider.current, 'value', 'x'));

	// One spring owns the thumb for the entire gesture. Pointer movement
	// writes pixels directly (instant set); release/keyboard changes glide.
	const handleX = new Spring(untrack(() => restingX), {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	let restingTarget = untrack(() => restingX);

	function settleTo(x: number) {
		restingTarget = x;
		if (reduce.current) void handleX.set(x, { instant: true });
		else handleX.target = x;
	}

	$effect(() => {
		if (gesture || restingTarget === restingX) return;
		settleTo(restingX);
	});

	const fillRight = $derived(handleX.current >= endX ? geometry.width - 2 : handleX.current + 8);
	const fillX = $derived(fillRight - geometry.width + 2);

	// Part progressively over six pixels at each text edge instead of toggling.
	const split = $derived.by(() => {
		const x = handleX.current;
		const overlap = (start: number, end: number) =>
			Math.max(0, Math.min(1, (x + 4 - start) / 6, (end - x) / 6));
		return Math.max(
			overlap(TEXT_INSET, TEXT_INSET + geometry.labelWidth),
			overlap(
				geometry.width - TEXT_INSET - geometry.readoutWidth,
				geometry.width - TEXT_INSET
			)
		);
	});
	const stemOpacity = $derived(1 - split);
	const capTop = $derived(-split);
	const capBottom = $derived(split);

	const labelBounds = $derived({
		start: TEXT_INSET,
		end: TEXT_INSET + geometry.labelWidth
	});
	const readoutBounds = $derived({
		start: geometry.width - TEXT_INSET - geometry.readoutWidth,
		end: geometry.width - TEXT_INSET
	});
	const overlapsText = (x: number, bounds: { start: number; end: number }) =>
		x + 2 >= bounds.start && x - 2 <= bounds.end;
	const ticks = $derived(
		showTicks
			? stops
					.map((stop) => stop.x)
					.filter((x) => !overlapsText(x, labelBounds) && !overlapsText(x, readoutBounds))
			: []
	);

	function queueDragCommit(value: number) {
		pendingDragValue = value;
		if (dragFrame !== null) return;
		dragFrame = requestAnimationFrame(() => {
			dragFrame = null;
			if (pendingDragValue !== null) slider.commit(pendingDragValue);
			pendingDragValue = null;
		});
	}

	function cancelDragCommit() {
		if (dragFrame !== null) cancelAnimationFrame(dragFrame);
		dragFrame = null;
		pendingDragValue = null;
	}

	function endGesture(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const active = gesture;
		if (!active || active.id !== event.pointerId) return;
		// Clear before releasing capture: its lost-capture event must not commit twice.
		gesture = null;
		cancelDragCommit();
		dragging = false;
		if (!disabled && geometry.width > 0) {
			const x =
				event.type === 'pointerup' ? event.clientX - active.left - active.offset : active.x;
			const stop = nearestStop(stops, x);
			slider.commit(stop.value);
			settleTo(value === undefined ? stop.x : restingX);
		} else {
			settleTo(restingX);
		}
		releasePointer(event.currentTarget, event.pointerId);
	}

	function onKeyDown(event: KeyboardEvent) {
		if (disabled) return;
		const next =
			{
				ArrowRight: stops.find((stop) => stop.value > slider.current)?.value ?? slider.max,
				ArrowUp: stops.find((stop) => stop.value > slider.current)?.value ?? slider.max,
				ArrowLeft:
					stops.findLast((stop) => stop.value < slider.current)?.value ?? slider.min,
				ArrowDown:
					stops.findLast((stop) => stop.value < slider.current)?.value ?? slider.min,
				Home: slider.min,
				End: slider.max,
				PageUp: slider.max,
				PageDown: slider.min
			}[event.key] ?? undefined;
		if (next !== undefined) {
			event.preventDefault();
			slider.commit(next);
		}
	}
</script>

<div
	bind:this={trackEl}
	role="presentation"
	onpointerdown={(event) => {
		if (disabled || event.button !== 0 || gesture) return;
		const rect = event.currentTarget.getBoundingClientRect();
		if (!rect.width) return;
		event.preventDefault();
		const pointerX = event.clientX - rect.left;
		const thumbX = handleX.current;
		// Grabbing the thumb preserves the exact grab point. A track click waits
		// for release, so it glides to a dot without an intermediate jump.
		const offset = Math.abs(pointerX - thumbX - 2) <= 12 ? pointerX - thumbX : 2;
		gesture = { id: event.pointerId, left: rect.left, offset, x: thumbX };
		dragging = true;
		cancelDragCommit();
		capturePointer(event.currentTarget, event.pointerId);
		handleEl?.focus({ preventScroll: true });
	}}
	onpointermove={(event) => {
		if (!gesture || gesture.id !== event.pointerId || disabled) return;
		const x = Math.min(endX, Math.max(HANDLE_START, event.clientX - gesture.left - gesture.offset));
		gesture.x = x;
		void handleX.set(x, { instant: true });
		// Use the same piecewise map as the resting stops, so value and
		// position agree throughout the drag.
		queueDragCommit(mapBetweenStops(stops, x, 'x', 'value'));
	}}
	onpointerup={endGesture}
	onpointercancel={endGesture}
	onlostpointercapture={endGesture}
	class={cn(
		'relative h-10 w-full touch-none overflow-hidden rounded-lg bg-muted select-none',
		TOUCH_GESTURE_CLASS,
		disabled ? 'pointer-events-none opacity-50' : 'cursor-grab active:cursor-grabbing',
		className
	)}
>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-x-[2px] inset-y-0 overflow-hidden rounded-lg"
	>
		<div
			class="absolute inset-0 rounded-lg bg-foreground/15"
			style="transform: translateX({fillX}px);"
		></div>
	</div>
	<div aria-hidden="true" class="pointer-events-none absolute inset-0 text-foreground">
		<span
			bind:this={labelEl}
			class="absolute top-1/2 left-5 max-w-[40%] -translate-y-1/2 truncate text-sm leading-5 font-medium"
		>
			{label}
		</span>
		<span
			bind:this={readoutEl}
			class="absolute top-1/2 right-5 max-w-[40%] -translate-y-1/2 truncate text-sm leading-5 font-medium tracking-tight tabular-nums"
		>
			{format(slider.current)}
		</span>
		{#each ticks as left (left)}
			<span
				class="absolute top-1/2 size-1 -translate-y-1/2 rounded-full bg-foreground/25"
				style="left: {left}px;"
			></span>
		{/each}
	</div>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute top-2 left-0 h-6 w-1 text-foreground"
		style="transform: translateX({handleX.current}px) scaleY({dragging && !reduce.current ? 1.35 : 1});"
	>
		<span
			class="absolute top-0 size-1 rounded-full bg-current"
			style="transform: translateY({reduce.current ? 0 : capTop}px);"
		></span>
		<span
			class="absolute inset-y-0 w-1 rounded-full bg-current"
			style="opacity: {stemOpacity};"
		></span>
		<span
			class="absolute bottom-0 size-1 rounded-full bg-current"
			style="transform: translateY({reduce.current ? 0 : capBottom}px);"
		></span>
	</div>
	<button
		bind:this={handleEl}
		type="button"
		role="slider"
		tabindex={disabled ? -1 : 0}
		aria-label={ariaLabel ?? label}
		aria-valuemin={slider.min}
		aria-valuemax={slider.max}
		aria-valuenow={slider.current}
		aria-valuetext={(formatValueText ?? format)(slider.current)}
		aria-disabled={disabled || undefined}
		onkeydown={onKeyDown}
		class="absolute inset-0 cursor-grab touch-none rounded-lg border-0 outline-none active:cursor-grabbing"
	></button>
</div>
