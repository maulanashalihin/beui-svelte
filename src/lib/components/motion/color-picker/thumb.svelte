<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Spring as SpringType } from 'svelte/motion';

	export interface ColorPickerThumbProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Whether the pointer is dragging the thumb. */
		dragging: boolean;
		/** Thumb face color (CSS color). */
		color: string;
		/** Horizontal glide spring, read for the loupe's tilt. */
		glide: SpringType<number>;
		/** Horizontal position, percent of the rail (0-100). */
		x: () => number;
		/** Vertical position, percent of the rail (0-100). Omit for sliders. */
		y?: () => number;
		/** Classes merged onto the focusable thumb element. */
		class?: string;
		/** The focusable thumb element, for the drag hook to focus on grab. */
		element?: HTMLDivElement | null;
	}

	const CHECKERBOARD =
		'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 8px 8px';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		dragging,
		color,
		glide,
		x,
		y,
		class: className,
		element = $bindable(),
		...rest
	}: ColorPickerThumbProps = $props();

	const reduceHook = useReducedMotion();
	const lifted = $derived(dragging && !reduceHook.current);

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const thumbScale = new Spring(1, pressOpts);
	$effect(() => {
		thumbScale.target = lifted ? 0.78 : 1;
	});

	// The loupe lifts with a visible overshoot so it reads as picked up, unlike
	// the critically damped glide the thumb itself rides on. Its tilt follows
	// the glide velocity like a pendulum trailing the drag.
	const loupeLift = new Spring(0, { stiffness: 520 / 0.6, damping: 24 / 0.6 });
	$effect(() => {
		loupeLift.target = lifted ? 1 : 0;
	});
	const tilt = new Spring(0, pressOpts);
	let prevGlide = untrack(() => glide.current);
	let prevAt = performance.now();
	$effect(() => {
		const cur = glide.current;
		const now = performance.now();
		const dt = now - prevAt;
		const velocity = dt > 0 ? ((cur - prevGlide) / dt) * 1000 : 0; // %/s
		prevGlide = cur;
		prevAt = now;
		const clamped = Math.max(-400, Math.min(400, velocity));
		tilt.target = reduceHook.current ? 0 : (-clamped / 400) * 16;
	});

	const loupeProgress = $derived(loupeLift.current);
	const showLoupe = $derived(lifted || loupeProgress > 0.01);
</script>

<div
	class="pointer-events-none absolute inset-0"
	style="transform: translate({x()}%, {y ? `${y()}%` : '0%'});"
>
	<div
		bind:this={element}
		{...rest}
		class={cn(
			'absolute left-0 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full outline-none',
			y ? 'top-0' : 'top-1/2',
			'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
			className
		)}
	>
		<span
			aria-hidden="true"
			class="block size-full rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.25)]"
			style="background-color: {color}; transform: scale({thumbScale.current});"
		></span>
		{#if showLoupe}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute bottom-[calc(100%+12px)] left-1/2 z-10 -ml-5 block size-10"
				style="opacity: {loupeProgress}; transform: translateY({(1 - loupeProgress) * 16}px) rotate({tilt.current}deg) scale({0.3 + 0.7 * loupeProgress}); transform-origin: 50% 130%;"
			>
				<!-- A square with one sharp corner, turned so the point aims at the thumb. -->
				<span
					class="absolute inset-0 -rotate-45 overflow-hidden rounded-[50%_50%_50%_0] border-[3px] border-white shadow-[0_0_0_1px_rgb(0_0_0/0.1),0_6px_16px_rgb(0_0_0/0.28)]"
					style="background: {CHECKERBOARD};"
				>
					<span class="absolute inset-0" style="background-color: {color};"></span>
				</span>
			</span>
		{/if}
	</div>
</div>
