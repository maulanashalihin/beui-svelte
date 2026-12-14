<script lang="ts" module>
	export interface FluidSliderProps {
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
		/** Text shown on the left of the track. */
		label?: string;
		/** Formats the value shown on the right. Default: `${v}%` */
		format?: (value: number) => string;
		/** Classes merged onto the slider track, the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE, SPRING_PRESS } from '../../ease';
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
		label,
		format = (v) => `${v}%`,
		class: className
	}: FluidSliderProps = $props();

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

	const smooth = new Spring(slider.percent, {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	$effect(() => {
		smooth.target = slider.percent;
		if (reduce.current) void smooth.set(slider.percent, { instant: true });
	});
	const pos = $derived(reduce.current ? slider.percent : smooth.current);
	// Reveal the fill by clipping a full-width layer rather than animating its
	// width, so no hairline of a sub-pixel-wide box is left at 0%.
	const clipPath = $derived(`inset(0 ${100 - pos}% 0 0 round 9999px)`);

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		scale.target = slider.dragging && !reduce.current ? 1.03 : 1;
	});
</script>

{#snippet row()}
	{#if label}<span class="truncate">{label}</span>{:else}<span></span>{/if}
	<span class="tabular-nums">{format(slider.current)}</span>
{/snippet}

<div
	bind:this={trackEl}
	role="presentation"
	onpointerdown={slider.onPointerDown}
	onpointermove={slider.onPointerMove}
	onpointerup={slider.onPointerUp}
	onpointercancel={slider.onPointerCancel}
	onlostpointercapture={slider.onLostPointerCapture}
	class={cn(
		'relative flex h-12 w-full touch-none overflow-hidden rounded-full bg-muted',
		TOUCH_GESTURE_CLASS,
		disabled ? 'pointer-events-none opacity-50' : 'cursor-grab active:cursor-grabbing',
		className
	)}
	style="transform: scale({scale.current});"
>
	<!-- uncovered label — sits on the muted track -->
	<div
		class="pointer-events-none absolute inset-0 flex items-center justify-between px-5 text-sm font-medium text-foreground"
	>
		{@render row()}
	</div>

	<!-- fill + the same label, both clipped to the value, so the text inverts
		as the fill covers it. The clip's rounded right edge is the liquid cap. -->
	<div class="absolute inset-0" style="clip-path: {clipPath};">
		<div class="absolute inset-0 bg-primary"></div>
		<div
			class="pointer-events-none absolute inset-0 flex items-center justify-between px-5 text-sm font-medium text-primary-foreground"
		>
			{@render row()}
		</div>
	</div>

	<!-- focusable, keyboard-controlled handle surface. The ring is inset — an
		outset one is clipped away by the track's overflow-hidden. -->
	<button
		bind:this={handleEl}
		type="button"
		role="slider"
		tabindex={disabled ? -1 : 0}
		aria-label={ariaLabel}
		aria-valuemin={slider.min}
		aria-valuemax={slider.max}
		aria-valuenow={slider.current}
		aria-valuetext={(formatValueText ?? format)(slider.current)}
		aria-disabled={disabled || undefined}
		onkeydown={slider.onKeyDown}
		class="absolute inset-0 cursor-grab touch-none rounded-full ring-foreground/40 outline-none focus-visible:ring-4 active:cursor-grabbing"
	></button>
</div>
