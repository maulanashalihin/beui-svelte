<script lang="ts" module>
	export interface NumberTickerDigitProps {
		/** Digit this column rolls to (0–9). */
		digit: number;
		/** Entrance delay in seconds. */
		delay?: number;
		/** Roll duration in seconds. */
		duration?: number;
		/** Add a small blur during digit rolls. */
		blur?: boolean;
		/** Classes merged onto the rolling column slot. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	const DIGIT_HEIGHT_EM = 1.1;
	const DIGITS = Array.from({ length: 10 }, (_, n) => n);

	let {
		digit,
		delay = 0,
		duration = 0.9,
		blur = false,
		class: className
	}: NumberTickerDigitProps = $props();

	const reduce = useReducedMotion();
	const y = new Tween(0, { easing: easeOut });
	const blurP = new Tween(1, { duration: 200, easing: easeOut });

	$effect(() => {
		const target = Number.isFinite(digit) ? -digit * DIGIT_HEIGHT_EM : 0;
		if (reduce.current) {
			void y.set(target, { duration: 0 });
			blurP.target = 1;
			return;
		}
		y.set(target, { duration: duration * 1000, delay: delay * 1000, easing: easeOut });
		if (blur && Number.isFinite(digit)) {
			blurP.set(0, { duration: 0 });
			const blurDur = Math.min(duration * 0.75, 0.32) * 1000;
			setTimeout(() => blurP.set(1, { duration: blurDur, easing: easeOut }), delay * 1000);
		} else {
			blurP.target = 1;
		}
	});
</script>

<!--
	The invisible in-flow digit gives the slot a real text baseline so it
	lines up with surrounding text; clip-path clips the rolling column
	without moving that baseline the way overflow: hidden would.
-->
<span
	class={cn('relative inline-block text-center [clip-path:inset(0)]', className)}
	style="height: {DIGIT_HEIGHT_EM}em; line-height: {DIGIT_HEIGHT_EM}em; width: 1ch;"
>
	<span class="invisible">{digit}</span>
	<span
		class="absolute inset-x-0 top-0 flex flex-col items-center will-change-[transform,filter]"
		style="transform: translateY({y.current}em); filter: blur({blur && !reduce.current
			? (1 - blurP.current) * 10
			: 0}px);"
	>
		{#each DIGITS as n (n)}
			<span class="flex h-[1.1em] items-center justify-center leading-none">{n}</span>
		{/each}
	</span>
</span>
