<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ScrollRevealProps {
		/** Slide distance in px before reveal. Default: 16 */
		y?: number;
		/** Enter blur in px (kept ≤ 10 per motion conventions). Default: 8 */
		blur?: number;
		/** Reveal duration in seconds. Default: 0.6 */
		duration?: number;
		/** Wait before the reveal starts, in seconds. Default: 0 */
		delay?: number;
		/** Reveal only once (default) or every time it enters view. */
		once?: boolean;
		/** Portion of the element that must be visible to trigger. Default: 0.3 */
		amount?: 'some' | 'all' | number;
		/** Classes merged onto the wrapper element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		y = 16,
		blur = 8,
		duration = 0.6,
		delay = 0,
		once = true,
		amount = 0.3,
		class: className
	}: ScrollRevealProps = $props();

	const reduce = useReducedMotion();
	let el = $state<HTMLDivElement | null>(null);
	const threshold = untrack(() => (amount === 'some' ? 0.01 : amount === 'all' ? 1 : amount));
	const inView = useInView(() => el, { once: untrack(() => once), amount: threshold });

	const p = new Spring(0, { stiffness: 90, damping: 20 });
	$effect(() => {
		const target = inView.current ? 1 : 0;
		if (reduce.current) {
			void p.set(target, { instant: true });
			return;
		}
		const t = setTimeout(() => (p.target = target), delay * 1000);
		return () => clearTimeout(t);
	});

	const style = $derived(
		reduce.current
			? `opacity: ${p.current};`
			: `opacity: ${p.current}; transform: translateY(${(1 - p.current) * y}px); filter: blur(${(1 - p.current) * blur}px); transition-duration: ${duration}s;`
	);
</script>

<div bind:this={el} class={cn(className)} style={style}>
	{@render children?.()}
</div>
