<script lang="ts" module>
	export interface RangeSliderProps {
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
		/** Render a tick dot at each step. Default: true */
		showTicks?: boolean;
		/** Classes merged onto the slider track. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE } from '../../ease';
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
		showTicks = true,
		class: className
	}: RangeSliderProps = $props();

	const reduce = useReducedMotion();
	let trackEl = $state<HTMLDivElement | null>(null);
	let handleEl = $state<HTMLElement | null>(null);
	let trackWidth = $state(292);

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

	$effect(() => {
		if (!trackEl) return;
		const track = trackEl;
		const measure = () => {
			const w = track.getBoundingClientRect().width;
			if (w > 0) trackWidth = w;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(track);
		return () => observer.disconnect();
	});

	// Spring-smoothed position drives both the thumb and the fill.
	const smooth = new Spring(slider.percent, {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	$effect(() => {
		smooth.target = slider.percent;
		if (reduce.current) void smooth.set(slider.percent, { instant: true });
	});

	const pos = $derived(reduce.current ? slider.percent : smooth.current);
	const thumbX = $derived(8 + (Math.max(0, trackWidth - 20) * pos) / 100);
	// The rounded fill extends 8px past its left edge; translate a full-size
	// fill inside the 2px inset clip so its corner never stretches.
	const fillTransform = $derived(
		pos >= 100 ? 'translateX(0%)' : `translateX(calc(${pos - 100}% + ${14 - 0.16 * pos}px))`
	);

	// Floor rather than round, so a range the step does not divide stops its
	// dots at the last whole step instead of drawing one past max.
	const steps = $derived(Math.floor(Number(((slider.max - slider.min) / slider.step).toFixed(6))));
	const ticks = $derived(
		showTicks && steps > 0 && steps <= 50
			? Array.from({ length: steps + 1 }, (_, i) =>
					Number((slider.min + i * slider.step).toFixed(6))
				)
			: []
	);
</script>

<div
	bind:this={trackEl}
	role="presentation"
	onpointerdown={slider.onPointerDown}
	onpointermove={slider.onPointerMove}
	onpointerup={slider.onPointerUp}
	onpointercancel={slider.onPointerCancel}
	onlostpointercapture={slider.onLostPointerCapture}
	class={cn(
		'relative flex h-10 w-full touch-none items-center overflow-hidden rounded-lg bg-muted',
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
			class="absolute inset-0 rounded-lg bg-primary/15"
			style="transform: {fillTransform};"
		></div>
	</div>

	<!-- Tick centres follow the same inset path as the handle centre. -->
	<div class="pointer-events-none absolute inset-y-0 inset-x-[10px]">
		{#each ticks as t (t)}
			{@const tp = ((t - slider.min) / (slider.max - slider.min)) * 100}
			<span
				class="absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/25"
				style="left: {tp}%;"
			></span>
		{/each}
	</div>

	<!-- Keep the handle inside the rounded progress fill at both ends. -->
	<span
		bind:this={handleEl}
		role="slider"
		tabindex={disabled ? -1 : 0}
		aria-label={ariaLabel}
		aria-valuemin={slider.min}
		aria-valuemax={slider.max}
		aria-valuenow={slider.current}
		aria-valuetext={formatValueText?.(slider.current)}
		aria-disabled={disabled || undefined}
		onkeydown={slider.onKeyDown}
		class="absolute top-1/2 left-0 h-6 w-1 outline-none focus-visible:ring-4 ring-primary/30"
		style="transform: translate({thumbX}px, -50%);"
	>
		<span
			class="block h-full w-full rounded-full bg-primary"
			style="transform: scaleY({slider.dragging && !reduce.current ? 1.35 : 1}); transition: transform {reduce.current ? 'none' : '120ms cubic-bezier(0.16,1,0.3,1)'};"
		></span>
	</span>
</div>
