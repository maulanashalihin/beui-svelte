<script lang="ts" module>
	export interface WaveSliderProps {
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
		/** Number of bars drawn across the track. Default: 32 */
		bars?: number;
		/** Classes merged onto the slider track. */
		class?: string;
	}

	/** Bar count that reads as a wave without turning into a stripe pattern. */
	const BARS = 32;
	/** Width of the crest in bars — bigger spreads the bell wider. */
	const SPREAD = 2.6;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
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
		bars = BARS,
		class: className
	}: WaveSliderProps = $props();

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

	const head = $derived((slider.percent / 100) * (bars - 1));
	const lanes = $derived(
		Array.from({ length: bars }, (_, i) => {
			const distance = Math.abs(i - head);
			return {
				key: `bar-${i}`,
				distance,
				// Gaussian crest centred on the handle.
				crest: Math.exp(-(distance ** 2) / (2 * SPREAD ** 2)),
				filled: i <= Math.round(head)
			};
		})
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
		'relative flex h-20 w-full touch-none items-center justify-between gap-1',
		TOUCH_GESTURE_CLASS,
		disabled ? 'pointer-events-none opacity-50' : 'cursor-grab active:cursor-grabbing',
		className
	)}
>
	{#each lanes as lane (lane.key)}
		<span
			class={cn(
				'h-14 flex-1 origin-center rounded-full',
				// /45 keeps the unfilled track above the 3:1 non-text contrast floor
				lane.filled ? 'bg-primary' : 'bg-foreground/45'
			)}
			style="transform: scaleY({reduce.current
				? 0.4
				: 0.22 + lane.crest * (slider.dragging ? 0.78 : 0.6)}); transition: {reduce.current
				? 'none'
				: `transform 240ms cubic-bezier(0.34, 1.4, 0.64, 1) ${Math.min(lane.distance * 12, 120)}ms`};"
		></span>
	{/each}

	<button
		bind:this={handleEl}
		type="button"
		role="slider"
		tabindex={disabled ? -1 : 0}
		aria-label={ariaLabel}
		aria-valuemin={slider.min}
		aria-valuemax={slider.max}
		aria-valuenow={slider.current}
		aria-valuetext={formatValueText?.(slider.current)}
		aria-disabled={disabled || undefined}
		onkeydown={slider.onKeyDown}
		class="absolute inset-0 cursor-grab touch-none rounded-2xl ring-foreground/30 outline-none focus-visible:ring-4 active:cursor-grabbing"
	></button>
</div>
