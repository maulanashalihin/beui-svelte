<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DonutChartPlotProps {
		/** Centered overlay, usually `DonutChartCenter`. */
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { useInView } from '../../../hooks/use-in-view.svelte';
	import { cn } from '../../../utils';
	import { useDonutChart } from './context.svelte';
	import { DONUT_SIZE } from './model';
	import SegmentPath from './segment-path.svelte';

	let { children, class: className }: DonutChartPlotProps = $props();

	const ctx = useDonutChart();

	/*
	 * The ring sweeps in once it scrolls into view: it turns from -90deg and
	 * grows while segments fade in clockwise, 60ms apart. Hovering a segment, or
	 * focusing its legend item, pops it outward from the ring's centre and fades
	 * the rest. Everything animates transform and opacity. Hover is read from
	 * static hit arcs, so a popping segment never slides out from under the
	 * pointer and toggles itself. Reduced motion: the ring appears in place and
	 * emphasis changes without easing.
	 */

	const CENTER = DONUT_SIZE / 2;
	const RING_ORIGIN = `transform-box: view-box; transform-origin: ${CENTER}px ${CENTER}px;`;

	let rootEl = $state<HTMLDivElement | null>(null);
	const inViewHook = useInView(() => rootEl, { once: true, amount: 0.4 });
	const inView = $derived(inViewHook.current);
	const shown = $derived(ctx.reduce || inView);
	// Stagger segments only for the first sweep, not when emphasis clears.
	let entered = $state(false);
	$effect(() => {
		if (!shown || entered) return;
		const timer = setTimeout(() => (entered = true), ctx.reduce ? 0 : 950);
		return () => clearTimeout(timer);
	});

	const sweep = new Tween(0, { duration: 900, easing: easeOut });
	$effect(() => {
		if (!shown) return;
		if (ctx.reduce) void sweep.set(1, { duration: 0 });
		else void sweep.set(1, { duration: 900, easing: easeOut });
	});
</script>

<div bind:this={rootEl} class={cn('relative mx-auto aspect-square w-full max-w-64', className)}>
	<svg
		viewBox="0 0 {DONUT_SIZE} {DONUT_SIZE}"
		role="img"
		aria-label={ctx.label}
		class="size-full overflow-visible"
	>
		<circle
			cx={CENTER}
			cy={CENTER}
			r={ctx.radius}
			fill="none"
			stroke-width={ctx.thickness}
			class="stroke-muted"
			opacity={0.6}
		/>
		<g
			style="{RING_ORIGIN} transform: rotate({-90 * (1 - sweep.current)}deg) scale({0.88 +
				0.12 * sweep.current}); opacity: {sweep.current}"
		>
			{#each ctx.placed as segment, index (segment.id)}
				<SegmentPath
					d={segment.path}
					color={segment.color}
					thickness={ctx.thickness}
					focused={ctx.active === segment.id}
					dimmed={ctx.active !== null && ctx.active !== segment.id}
					{shown}
					{entered}
					{index}
					reduce={ctx.reduce}
				/>
			{/each}
		</g>
		<!-- Static, slightly wider hit arcs own hover. They never scale, so the
		     pointer stays on the same segment while its visual pops. The svg's
		     img role already hides them; the legend carries keyboard access. -->
		<g>
			{#each ctx.placed as segment (segment.id)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<path
					d={segment.path}
					fill="none"
					stroke="transparent"
					stroke-width={ctx.thickness + 8}
					stroke-linecap="round"
					pointer-events={shown ? 'stroke' : 'none'}
					class="cursor-pointer"
					onpointerenter={ctx.canHover ? () => ctx.setActive(segment.id) : undefined}
					onpointerleave={ctx.canHover ? () => ctx.setActive(null) : undefined}
				/>
			{/each}
		</g>
	</svg>
	{#if children}
		<div
			class="pointer-events-none absolute inset-0 flex items-center justify-center text-center"
		>
			{@render children()}
		</div>
	{/if}
</div>
