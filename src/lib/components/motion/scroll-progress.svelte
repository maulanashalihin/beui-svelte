<script lang="ts" module>
	// Soft follow so the indicator trails the scroll smoothly instead of snapping;
	// looser than the UI springs in lib/ease.ts on purpose.
	const PROGRESS_SPRING = { stiffness: 120, damping: 30, mass: 0.6 };

	export interface ScrollProgressBarProps {
		/** A thin horizontal bar. */
		variant?: 'bar';
		/** Edge the bar sits on. Default: "top" */
		position?: 'top' | 'bottom';
		/** Bar thickness in px. Default: 2 */
		height?: number;
		/** Position the bar with `fixed` (page) or `absolute` (embedded). Default: true */
		fixed?: boolean;
		/** Override the scroll source (0..1). Defaults to the page via useSmoothScroll. */
		progress?: { readonly current: number };
		/** Spring-smooth the value. Disabled automatically under reduced motion. Default: true */
		spring?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}

	export interface ScrollProgressCircleProps {
		variant: 'circle';
		/** Diameter in px. Default: 40 */
		size?: number;
		/** Stroke width in px. Default: 3 */
		thickness?: number;
		/** Override the scroll source (0..1). Defaults to the page via useSmoothScroll. */
		progress?: { readonly current: number };
		/** Spring-smooth the value. Disabled automatically under reduced motion. Default: true */
		spring?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}

	export type ScrollProgressProps = ScrollProgressBarProps | ScrollProgressCircleProps;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { useSmoothScroll } from './smooth-scroll.svelte';

	let props: ScrollProgressProps = $props();

	const reduce = useReducedMotion();
	const fallback = useSmoothScroll();
	const springEnabled = $derived(props.spring ?? true);

	const smooth = new Spring(0, {
		stiffness: PROGRESS_SPRING.stiffness / PROGRESS_SPRING.mass,
		damping: PROGRESS_SPRING.damping / PROGRESS_SPRING.mass
	});
	const raw = $derived(props.progress?.current ?? fallback.progress.current);
	$effect(() => {
		smooth.target = raw;
		if (reduce.current) void smooth.set(raw, { instant: true });
	});
	const value = $derived(springEnabled && !reduce.current ? smooth.current : raw);

	const isCircle = $derived(props.variant === 'circle');
	const size = $derived(isCircle ? ((props as ScrollProgressCircleProps).size ?? 40) : 0);
	const thickness = $derived(
		isCircle ? ((props as ScrollProgressCircleProps).thickness ?? 3) : 0
	);
	const radius = $derived((size - thickness) / 2);
	const circumference = $derived(2 * Math.PI * radius);
	const dashOffset = $derived(circumference * (1 - value));
</script>

{#if isCircle}
	<svg
		aria-hidden="true"
		focusable="false"
		role="presentation"
		width={size}
		height={size}
		viewBox="0 0 {size} {size}"
		class={cn('text-foreground', props.class)}
	>
		<circle
			cx={size / 2}
			cy={size / 2}
			r={radius}
			fill="none"
			stroke-width={thickness}
			class="stroke-current opacity-15"
		/>
		<circle
			cx={size / 2}
			cy={size / 2}
			r={radius}
			fill="none"
			stroke-width={thickness}
			stroke-linecap="round"
			class="stroke-current"
			stroke-dasharray={circumference}
			stroke-dashoffset={dashOffset}
			transform="rotate(-90 {size / 2} {size / 2})"
		/>
	</svg>
{:else}
	{@const bar = props as ScrollProgressBarProps}
	<div
		aria-hidden="true"
		class={cn(
			'right-0 left-0 z-50 origin-left bg-primary',
			(bar.fixed ?? true) ? 'fixed' : 'absolute',
			(bar.position ?? 'top') === 'top' ? 'top-0' : 'bottom-0',
			props.class
		)}
		style="height: {bar.height ?? 2}px; transform: scaleX({value});"
	></div>
{/if}
