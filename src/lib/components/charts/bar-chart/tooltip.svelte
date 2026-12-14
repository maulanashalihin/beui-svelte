<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { XYTooltipRow } from '../xy/tooltip-content.svelte';

	export type { XYTooltipRow };

	export interface BarChartTooltipData {
		/** Inspected category label. */
		category: string;
		/** Index of the inspected category. */
		index: number;
		/** One row per visible series at the inspected category. */
		rows: XYTooltipRow[];
		/** Sum over the visible series at the inspected category. */
		total: number;
	}

	export interface BarChartTooltipProps {
		/**
		 * Custom panel content. Receives the inspected category's data; omit
		 * for the default per-series readout.
		 */
		children?: Snippet<[BarChartTooltipData]>;
		/** Classes merged onto the tooltip panel. */
		class?: string;
		/** Which side of the anchor the tooltip opens on. Default: "top" */
		side?: 'top' | 'right' | 'bottom' | 'left';
	}
</script>

<script lang="ts">
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import XYTooltipContent from '../xy/tooltip-content.svelte';
	import { useBarChart } from './context.svelte';

	let { children, class: className, side = 'top' }: BarChartTooltipProps = $props();

	const ctx = useBarChart();

	const category = $derived(ctx.categories[ctx.activeIndex]);
	const rows = $derived(
		ctx.visibleRows.map((row) => ({
			id: row.id,
			name: row.name,
			color: row.color,
			value: row.values[ctx.activeIndex] ?? null
		}))
	);
	const total = $derived(ctx.totals[ctx.activeIndex] ?? 0);
	const reach = $derived(
		ctx.layout === 'stacked' ? total : Math.max(0, ...rows.map((row) => row.value ?? 0))
	);
	const along = $derived(Math.min(1, reach / (ctx.domain.max || 1)));
	const across = $derived(
		(Math.max(ctx.order.indexOf(ctx.activeIndex), 0) + 0.5) / Math.max(ctx.categories.length, 1)
	);
	const anchorPoint = $derived(
		ctx.orientation === 'vertical' ? { x: across, y: 1 - along } : { x: along, y: across }
	);
</script>

<!--
	Follows the pointer like the other beUI charts' readouts. Keyboard
	inspection, which has no pointer, anchors at the end of the category's
	longest bar instead.
-->
<Tooltip
	id={ctx.tooltipId}
	followCursor
	{anchorPoint}
	open={ctx.open && category !== undefined}
	onOpenChange={ctx.setOpen}
>
	<TooltipAnchor el={ctx.plotEl} />
	<TooltipContent {side} {anchorPoint} class={cn('max-w-64', className)}>
		{#if category !== undefined}
			{#if children}
				{@render children({ category, index: ctx.activeIndex, rows, total })}
			{:else}
				<XYTooltipContent
					title={category}
					{rows}
					formatValue={ctx.formatValue}
					total={ctx.layout === 'stacked' && rows.length > 1 ? total : undefined}
					compact
					t={ctx.xy}
				/>
			{/if}
		{/if}
	</TooltipContent>
</Tooltip>
