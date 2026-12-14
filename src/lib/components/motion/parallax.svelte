<script lang="ts" module>
	import type { Snippet } from 'svelte';

	// Soft follow so the drift trails the scroll smoothly; looser than the UI
	// springs in lib/ease.ts on purpose.
	const PARALLAX_SPRING = { stiffness: 120, damping: 30, mass: 0.6 };

	export interface ParallaxProps {
		/**
		 * Drift as a fraction of the element's travel through the viewport.
		 * Positive moves with the scroll (foreground), negative against it
		 * (background). ~0.1–0.5 reads best. Default: 0.3
		 */
		speed?: number;
		/** Drift sideways or up and down as the page scrolls. Default: "y" */
		axis?: 'x' | 'y';
		/** Scroll container for contained scroll areas. Defaults to the viewport. */
		container?: HTMLElement | null;
		/** Spring-smooth the drift. Disabled automatically under reduced motion. Default: true */
		spring?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		speed = 0.3,
		axis = 'y',
		container = null,
		spring = true,
		class: className
	}: ParallaxProps = $props();

	const reduce = useReducedMotion();
	let el = $state<HTMLDivElement | null>(null);
	let progress = $state(0);

	// progress 0→1 as the element crosses the viewport (start end → end start).
	$effect(() => {
		const node = el;
		if (!node) return;
		let raf = 0;
		const update = () => {
			const rect = node.getBoundingClientRect();
			const vpTop = container ? container.getBoundingClientRect().top : 0;
			const vpHeight = container ? container.clientHeight : window.innerHeight;
			const total = vpHeight + rect.height;
			progress = total > 0 ? Math.min(1, Math.max(0, (vpTop + vpHeight - rect.top) / total)) : 0;
		};
		const schedule = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(update);
		};
		update();
		const scrollTarget: Window | HTMLElement = container ?? window;
		scrollTarget.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		return () => {
			cancelAnimationFrame(raf);
			scrollTarget.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
		};
	});

	const travel = $derived(speed * 100);
	const drift = $derived(travel - progress * travel * 2);

	const smooth = new Spring(untrack(() => drift), {
		stiffness: PARALLAX_SPRING.stiffness / PARALLAX_SPRING.mass,
		damping: PARALLAX_SPRING.damping / PARALLAX_SPRING.mass
	});
	$effect(() => {
		smooth.target = drift;
		if (reduce.current) void smooth.set(drift, { instant: true });
	});
	const value = $derived(spring && !reduce.current ? smooth.current : drift);
</script>

<div
	bind:this={el}
	class={cn(className)}
	style={reduce.current
		? undefined
		: axis === 'x'
			? `transform: translateX(${value}px);`
			: `transform: translateY(${value}px);`}
>
	{@render children?.()}
</div>
