<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { XYTooltipRow } from '../xy/tooltip-content.svelte';

	export type { XYTooltipRow };

	export interface LineChartTooltipData {
		/** Inspected category label. */
		category: string;
		/** Index of the inspected category. */
		index: number;
		/** One row per visible series at the inspected category. */
		rows: XYTooltipRow[];
	}

	export interface LineChartTooltipProps {
		/**
		 * Custom panel content. Receives the inspected point's data; omit
		 * for the default per-series readout.
		 */
		children?: Snippet<[LineChartTooltipData]>;
		/** Classes merged onto the tooltip panel. */
		class?: string;
		/**
		 * `auto` sits right of the point, flips left near the right edge, and on
		 * plots too narrow for either moves above or below the point instead.
		 * Default: "auto"
		 */
		side?: 'auto' | 'left' | 'right';
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import TooltipSurface from '../../motion/tooltip/tooltip-surface.svelte';
	import { cn } from '../../../utils';
	import { portalTo } from '../xy/portal-to';
	import XYTooltipContent from '../xy/tooltip-content.svelte';
	import { useLineChart } from './context.svelte';

	let { children, class: className, side = 'auto' }: LineChartTooltipProps = $props();

	const ctx = useLineChart();

	const GAP = 16;
	/** The panel may extend this far into the axis gutters beside the plot, in px. */
	const BLEED = { left: 40, right: 12 } as const;
	// Softer than the crosshair's layout spring on purpose: the panel trails a
	// beat behind the point it describes instead of moving rigidly with it.
	const FOLLOW = { stiffness: 260, damping: 28, mass: 0.7 } as const;

	const category = $derived(ctx.loading ? undefined : ctx.categories[ctx.activeIndex]);
	const visible = $derived(ctx.open && category !== undefined && ctx.overlayEl !== null);

	const rows = $derived(
		ctx.visibleRows.map((row) => ({
			id: row.id,
			name: row.name,
			color: row.color,
			value: row.values[ctx.activeIndex] ?? null
		}))
	);
	const top = $derived.by(() => {
		const values = rows.flatMap((row) => (row.value === null ? [] : [row.value]));
		return values.length ? Math.max(...values) : ctx.domain.max;
	});
	const n = $derived(ctx.categories.length);
	const px = $derived(
		(n === 1 ? 0.5 : Math.max(ctx.activeIndex, 0) / (n - 1)) * ctx.geometry.width
	);
	const py = $derived(
		((ctx.domain.max - top) / (ctx.domain.max - ctx.domain.min || 1)) * ctx.geometry.height
	);

	let panelEl = $state<HTMLDivElement | null>(null);
	// Kept between openings: the panel's size barely changes from one point to the next.
	let size = $state({ width: 224, height: 96 });
	$effect(() => {
		if (!visible || !panelEl) return;
		const node = panelEl;
		const update = () => {
			const next = { width: node.offsetWidth, height: node.offsetHeight };
			if (size.width !== next.width || size.height !== next.height) size = next;
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(node);
		return () => observer.disconnect();
	});

	const placement = $derived.by(() => {
		const W = ctx.geometry.width;
		const H = ctx.geometry.height;
		void H;
		const minX = -BLEED.left;
		const maxX = W + BLEED.right;
		const fitsRight = px + GAP + size.width <= maxX;
		const fitsLeft = px - GAP - size.width >= minX;
		if (side === 'right' || (side === 'auto' && fitsRight)) return 'right';
		if (side === 'left' || (side === 'auto' && fitsLeft)) return 'left';
		return py - GAP - size.height >= 0 ? 'above' : 'below';
	});

	const position = $derived.by(() => {
		const W = ctx.geometry.width;
		const H = ctx.geometry.height;
		const minX = -BLEED.left;
		const maxX = W + BLEED.right;
		const clampX = (value: number) => Math.min(Math.max(value, minX), maxX - size.width);
		const clampY = (value: number) =>
			Math.min(Math.max(value, -8), Math.max(-8, H + 8 - size.height));
		if (placement === 'right') return { x: px + GAP, y: clampY(py - size.height / 2) };
		if (placement === 'left')
			return { x: px - GAP - size.width, y: clampY(py - size.height / 2) };
		return {
			x: clampX(px - size.width / 2),
			y: placement === 'above' ? py - GAP - size.height : py + GAP
		};
	});

	const origin = $derived(
		placement === 'right'
			? 'left center'
			: placement === 'left'
				? 'right center'
				: placement === 'above'
					? 'bottom center'
					: 'top center'
	);

	const followOpts = { stiffness: FOLLOW.stiffness / FOLLOW.mass, damping: FOLLOW.damping / FOLLOW.mass };
	const posX = new Spring(untrack(() => position.x), followOpts);
	const posY = new Spring(untrack(() => position.y), followOpts);
	// The first opening starts at the panel position (as in React, whose
	// `initial` is the target); later openings/ moves spring after the point.
	let wasVisible = false;
	$effect(() => {
		const next = position;
		const isVisible = visible;
		if (ctx.reduce || ctx.touching || (isVisible && !wasVisible)) {
			void posX.set(next.x, { instant: true });
			void posY.set(next.y, { instant: true });
		} else {
			posX.target = next.x;
			posY.target = next.y;
		}
		wasVisible = isVisible;
	});
</script>

<!--
	A panel inside the plot that springs after the inspected point, beside its
	highest visible value, so it never covers the dots it describes.
-->
{#if visible && category !== undefined}
	<div
		use:portalTo={ctx.overlayEl}
		bind:this={panelEl}
		class="pointer-events-none absolute top-0 left-0 z-10 w-max"
		style="transform: translate3d({posX.current}px, {posY.current}px, 0)"
	>
		<TooltipSurface
			id={ctx.tooltipId}
			style="--tooltip-origin: {origin}"
			class={cn('max-w-[min(20rem,calc(100vw-2rem))] py-2', className)}
		>
			{#if children}
				{@render children({ category, index: ctx.activeIndex, rows })}
			{:else}
				<XYTooltipContent
					title={category}
					{rows}
					formatValue={ctx.formatValue}
					t={ctx.xy}
				/>
			{/if}
		</TooltipSurface>
	</div>
{/if}
