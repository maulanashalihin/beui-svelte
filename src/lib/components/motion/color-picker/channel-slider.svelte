<script lang="ts" module>
	export interface ColorPickerChannelSliderProps {
		/** Current channel value (0..max). */
		value: number;
		/** Channel maximum. */
		max: number;
		/** Called with the new channel value while dragging or stepping. */
		onValue: (next: number) => void;
		/** Accessible name for the slider. */
		label: string;
		/** Announced value text. */
		valueText: string;
		/** Track background (CSS). */
		background: string;
		/** Thumb face color (CSS color). */
		thumbColor: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { TOUCH_GESTURE_CLASS } from '../../../touch';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';
	import { createGlide, keyStep, useColorDrag } from './drag.svelte';
	import Thumb from './thumb.svelte';

	let {
		value,
		max,
		onValue,
		label,
		valueText,
		background,
		thumbColor,
		class: className
	}: ColorPickerChannelSliderProps = $props();

	const ctx = useColorPickerContext('ColorPicker slider');
	const reduceHook = useReducedMotion();

	let railEl = $state<HTMLDivElement | null>(null);
	let thumbEl = $state<HTMLDivElement | null>(null);

	const drag = useColorDrag({
		onPoint: (px) => onValue(px * max),
		onEnd: () => ctx.commit(),
		disabled: () => ctx.disabled,
		railEl: () => railEl,
		thumbEl: () => thumbEl
	});

	const xGlide = createGlide(
		() => (value / max) * 100,
		() => reduceHook.current
	);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	role="presentation"
	onpointerdown={drag.onPointerDown}
	onpointermove={drag.onPointerMove}
	onpointerup={drag.onPointerUp}
	onpointercancel={drag.onPointerCancel}
	class={cn(
		'relative h-3.5 w-full touch-none rounded-full',
		TOUCH_GESTURE_CLASS,
		ctx.disabled ? 'cursor-not-allowed' : 'cursor-pointer',
		className
	)}
	style="background: {background};"
>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/10 ring-inset"
	></div>
	<!-- The rail is inset by half a thumb so the thumb never leaves the rounded track. -->
	<div bind:this={railEl} class="absolute inset-y-0 right-[9px] left-[9px]">
		<Thumb
			bind:element={thumbEl}
			dragging={drag.dragging}
			color={thumbColor}
			glide={xGlide}
			x={() => xGlide.current}
			role="slider"
			tabindex={ctx.disabled ? -1 : 0}
			aria-label={label}
			aria-orientation="horizontal"
			aria-valuemin={0}
			aria-valuemax={max}
			aria-valuenow={Math.round(value)}
			aria-valuetext={valueText}
			aria-disabled={ctx.disabled || undefined}
			onkeydown={(event: KeyboardEvent) => {
				if (ctx.disabled) return;
				const step = keyStep(event, 10);
				if (!step) return;
				event.preventDefault();
				if (step === 'min') onValue(0);
				else if (step === 'max') onValue(max);
				else onValue(Math.round(value) + step.delta);
				ctx.commit();
			}}
		/>
	</div>
</div>
