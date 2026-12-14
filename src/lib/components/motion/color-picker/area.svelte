<script lang="ts" module>
	export interface ColorPickerAreaProps {
		/** Accessible name for the 2D thumb. Default "Saturation and brightness" */
		label?: string;
		/** Classes merged onto the area element. */
		class?: string;
	}

	const AREA_RADIUS = 12;
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { TOUCH_GESTURE_CLASS } from '../../../touch';
	import { cn } from '../../../utils';
	import { COLOR_PICKER_MORPH_KEY, useColorPickerContext } from './root.svelte';
	import { createGlide, keyStep, useColorDrag } from './drag.svelte';
	import Thumb from './thumb.svelte';

	let { label, class: className }: ColorPickerAreaProps = $props();

	const ctx = useColorPickerContext('ColorPickerArea');
	// True inside ColorPickerContent, where the area arrives from the trigger chip.
	const morph = getContext<boolean>(COLOR_PICKER_MORPH_KEY) ?? false;
	const reduceHook = useReducedMotion();
	const reduceNow = () => reduceHook.current;

	let railEl = $state<HTMLDivElement | null>(null);
	let thumbEl = $state<HTMLDivElement | null>(null);

	const drag = useColorDrag({
		onPoint: (px, py) => ctx.update({ ...ctx.hsva, s: px * 100, v: (1 - py) * 100 }),
		onEnd: () => ctx.commit(),
		disabled: () => ctx.disabled,
		railEl: () => railEl,
		thumbEl: () => thumbEl
	});

	const xGlide = createGlide(
		() => ctx.hsva.s,
		() => reduceNow()
	);
	const yGlide = createGlide(
		() => 100 - ctx.hsva.v,
		() => reduceNow()
	);

	const morphing = $derived(morph && !reduceHook.current);
	const rgb = $derived(`rgb(${ctx.rgba.r} ${ctx.rgba.g} ${ctx.rgba.b})`);
	const sRounded = $derived(Math.round(ctx.hsva.s));
	const vRounded = $derived(Math.round(ctx.hsva.v));

	// Arriving from the chip, the solid color dissolves to reveal the spectrum
	// behind it, and the thumb fades in behind it.
	const dissolve = new Tween(untrack(() => (morph && !reduceHook.current ? 1 : 0)), {
		duration: 400,
		easing: easeOut,
		delay: 60
	});
	const thumbReveal = new Tween(untrack(() => (morph && !reduceHook.current ? 0 : 1)), {
		duration: 200,
		easing: easeOut,
		delay: 220
	});
	$effect(() => {
		if (!morphing) return;
		dissolve.set(0, { duration: 400, easing: easeOut, delay: 60 });
		thumbReveal.set(1, { duration: 200, easing: easeOut, delay: 220 });
		// Mount only: the dissolve is a one-shot entrance.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={railEl}
	role="presentation"
	onpointerdown={drag.onPointerDown}
	onpointermove={drag.onPointerMove}
	onpointerup={drag.onPointerUp}
	onpointercancel={drag.onPointerCancel}
	class={cn(
		'relative h-40 w-full touch-none',
		TOUCH_GESTURE_CLASS,
		ctx.disabled ? 'cursor-not-allowed' : 'cursor-crosshair',
		className
	)}
	style="border-radius: {AREA_RADIUS}px; background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl({ctx.hsva
		.h} 100% 50%));"
>
	{#if morphing}
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 rounded-[inherit]"
			style="background-color: {ctx.hex}; opacity: {dissolve.current};"
		></div>
	{/if}
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-black/10 ring-inset"
	></div>
	<div class="absolute inset-0" style="opacity: {thumbReveal.current};">
		<Thumb
			bind:element={thumbEl}
			dragging={drag.dragging}
			color={rgb}
			glide={xGlide}
			x={() => xGlide.current}
			y={() => yGlide.current}
			role="slider"
			tabindex={ctx.disabled ? -1 : 0}
			aria-label={label ?? ctx.t('area')}
			aria-roledescription={ctx.t('areaRole')}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={sRounded}
			aria-valuetext={ctx.t('areaValue', { saturation: sRounded, brightness: vRounded })}
			aria-disabled={ctx.disabled || undefined}
			onkeydown={(event: KeyboardEvent) => {
				if (ctx.disabled) return;
				const step = keyStep(event, 10);
				if (!step) return;
				event.preventDefault();
				if (step === 'min') ctx.update({ ...ctx.hsva, s: 0 });
				else if (step === 'max') ctx.update({ ...ctx.hsva, s: 100 });
				else if (step.axis === 'x') ctx.update({ ...ctx.hsva, s: ctx.hsva.s + step.delta });
				else ctx.update({ ...ctx.hsva, v: ctx.hsva.v + step.delta });
				ctx.commit();
			}}
		/>
	</div>
</div>
