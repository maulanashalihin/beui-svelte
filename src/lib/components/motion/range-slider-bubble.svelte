<script lang="ts" module>
	export interface BubbleSliderProps {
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
		/** Increment values snap to when dragging or using arrow keys. Default: 1 */
		step?: number;
		/** Ignores pointer and keyboard input. Default: false */
		disabled?: boolean;
		/** Accessible name for the slider handle. */
		'aria-label'?: string;
		/** Announced instead of the raw number. */
		formatValueText?: (value: number) => string;
		/** Play a tiny tick per step. Off by default. */
		sound?: boolean;
		/** Formats the value shown in the bubble. */
		format?: (value: number) => string;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Loose enough that the bubble keeps leaning a beat after the pointer stops.
	const SPRING_TILT = { stiffness: 260, damping: 22, mass: 0.4 } as const;
	/** Drag speed (px/s of track percent) that maxes out lean and squash. */
	const FULL_TILT = 320;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE, SPRING_PANEL, SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useSlider } from '../../hooks/use-slider.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		value = $bindable(),
		defaultValue,
		onValueChange,
		min = 0,
		max = 100,
		step = 1,
		disabled = false,
		'aria-label': ariaLabel,
		formatValueText,
		sound = false,
		format,
		class: className
	}: BubbleSliderProps = $props();

	const reduce = useReducedMotion();
	let trackEl = $state<HTMLDivElement | null>(null);
	let handleEl = $state<HTMLElement | null>(null);

	if (value === undefined) value = untrack(() => defaultValue ?? min);

	const slider = useSlider(untrack(() => ({
		value: () => value ?? min,
		setValue: (next) => (value = next),
		onValueChange,
		min: () => min,
		max: () => max,
		step: () => step,
		disabled: () => disabled,
		sound: () => sound,
		trackEl: () => trackEl,
		handleEl: () => handleEl
	})));

	// The value is already snapped to the step — rounding here would only
	// make the bubble disagree with aria-valuenow on a fractional scale.
	const readout = $derived(format ? format(slider.current) : slider.current);

	const smooth = new Spring(slider.percent, {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	$effect(() => {
		smooth.target = slider.percent;
		if (reduce.current) void smooth.set(slider.percent, { instant: true });
	});
	const pos = $derived(reduce.current ? slider.percent : smooth.current);

	// Velocity of the smoothed position (%/s), estimated per frame change.
	const lean = new Spring(0, {
		stiffness: SPRING_TILT.stiffness / SPRING_TILT.mass,
		damping: SPRING_TILT.damping / SPRING_TILT.mass
	});
	let prevPos = untrack(() => pos);
	let prevAt = performance.now();
	$effect(() => {
		const now = performance.now();
		const dt = Math.max(1, now - prevAt);
		const velocity = ((pos - prevPos) / dt) * 1000;
		prevPos = pos;
		prevAt = now;
		const target = Math.min(1, Math.max(-1, -velocity / FULL_TILT));
		lean.target = reduce.current ? 0 : target;
		// Decay back to upright when the track stops moving.
		const decay = setTimeout(() => (lean.target = 0), 90);
		return () => clearTimeout(decay);
	});
	const tilt = $derived(lean.current * 16);
	const squash = $derived(1 + Math.abs(lean.current) * 0.18);
	const stretch = $derived(1 - Math.abs(lean.current) * 0.12);

	const thumbScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		thumbScale.target = slider.dragging && !reduce.current ? 1.25 : 1;
	});

	const bubbleScale = new Spring(0.4, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});
	let bubbleMounted = $state(false);
	$effect(() => {
		if (slider.dragging) {
			bubbleMounted = true;
			bubbleScale.target = 1;
		} else {
			bubbleScale.target = 0.5;
			const t = setTimeout(() => (bubbleMounted = false), reduce.current ? 120 : 140);
			return () => clearTimeout(t);
		}
	});
</script>

<div
	class={cn(
		// px/pb leave room for the thumb, the bubble and the 48px hit area to
		// overhang the 8px track without escaping the component's own box
		'relative flex h-20 w-full items-end px-5 pb-5',
		disabled && 'pointer-events-none opacity-50',
		className
	)}
>
	<div
		bind:this={trackEl}
		role="presentation"
		onpointerdown={slider.onPointerDown}
		onpointermove={slider.onPointerMove}
		onpointerup={slider.onPointerUp}
		onpointercancel={slider.onPointerCancel}
		onlostpointercapture={slider.onLostPointerCapture}
		class={cn(
			'relative h-2 w-full touch-none rounded-full bg-muted',
			TOUCH_GESTURE_CLASS,
			!disabled && 'cursor-grab active:cursor-grabbing'
		)}
	>
		<div
			class="absolute inset-y-0 left-0 rounded-full bg-primary"
			style="width: {pos}%;"
		></div>

		<!-- thumb — overhangs the track by half its width at both ends -->
		<div
			class="absolute top-1/2 size-5 rounded-full border-2 border-primary bg-background shadow-sm"
			style="left: {pos}%; transform: translate(-50%, -50%) scale({thumbScale.current});"
		></div>

		<!-- bubble — anchored to the thumb, leaning with drag velocity -->
		{#if bubbleMounted}
			<div class="pointer-events-none absolute bottom-6" style="left: {pos}%; transform: translateX(-50%);">
				<div
					class="relative rounded-full bg-primary px-3 py-1 text-sm font-medium tabular-nums text-primary-foreground shadow-md"
					style={reduce.current
						? `opacity: ${slider.dragging ? 1 : 0}; transition: opacity 120ms ${'cubic-bezier(0.16, 1, 0.3, 1)'};`
						: `transform: rotate(${tilt}deg) scale(${bubbleScale.current * squash}, ${bubbleScale.current * stretch}) translateY(${(1 - bubbleScale.current) * 10}px); transform-origin: 50% 100%; opacity: ${Math.min(1, bubbleScale.current * 2.5)};`}
				>
					{readout}
					<span
						class="absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 rounded-[3px] bg-primary"
					></span>
				</div>
			</div>
		{/if}

		<!-- 8px of track is not a touch target — pad the hit area out to 48px -->
		<button
			bind:this={handleEl}
			type="button"
			role="slider"
			tabindex={disabled ? -1 : 0}
			aria-label={ariaLabel}
			aria-valuemin={slider.min}
			aria-valuemax={slider.max}
			aria-valuenow={slider.current}
			aria-valuetext={(formatValueText ?? format)?.(slider.current)}
			aria-disabled={disabled || undefined}
			onkeydown={slider.onKeyDown}
			class="absolute inset-x-0 -inset-y-5 cursor-grab touch-none rounded-full ring-foreground/30 outline-none focus-visible:ring-4 active:cursor-grabbing"
		></button>
	</div>
</div>
