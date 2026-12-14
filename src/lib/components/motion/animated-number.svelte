<script lang="ts" module>
	export interface AnimatedNumberProps {
		/** Number to count to. Changes count from the last shown value. */
		value: number;
		/** Length of each count, in seconds. Default: 1.2 */
		duration?: number;
		/** Formats each frame's number. Defaults to a rounded, locale-grouped integer. */
		format?: (n: number) => string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Wait until the number scrolls into view before counting. Default: true */
		startOnView?: boolean;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		value,
		duration = 1.2,
		format = (n) => Math.round(n).toLocaleString(),
		class: className,
		startOnView = true
	}: AnimatedNumberProps = $props();

	const reduce = useReducedMotion();
	let rootEl = $state<HTMLElement | null>(null);
	const inView = useInView(() => rootEl, { once: true, amount: 0.6 });

	const tween = new Tween(0, { easing: easeOut });

	$effect(() => {
		if (startOnView && !inView.current) return;
		if (reduce.current) {
			void tween.set(value, { duration: 0 });
			return;
		}
		tween.set(value, { duration: duration * 1000, easing: easeOut });
	});
</script>

<span bind:this={rootEl} class={cn('tabular-nums', className)}>
	{format(tween.current)}
</span>
