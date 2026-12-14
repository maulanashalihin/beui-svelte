<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HeatCalendarTooltipData } from './context.svelte';

	export interface HeatCalendarTooltipProps {
		children?: Snippet<[HeatCalendarTooltipData]>;
		/** Classes merged onto the tooltip surface. */
		class?: string;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getHeatCalendar } from './context.svelte';

	let { children, class: className }: HeatCalendarTooltipProps = $props();

	const ctx = getHeatCalendar('HeatCalendarTooltip');
	let dismissed = $state<string | null>(null);
	const tipKey = $derived(ctx.tip ? `${ctx.tip.w}-${ctx.tip.d}` : null);
	const anchorPoint = $derived.by(() => {
		const grid = ctx.gridEl;
		const tip = ctx.tip;
		void ctx.gridWidth;
		void ctx.gridHeight;
		if (!grid || !tip) return { x: 0.5, y: 0.5 };
		const cell = grid.querySelector<HTMLElement>(`[data-heat-cell="${tip.w}-${tip.d}"]`);
		if (!cell) return { x: 0.5, y: 0.5 };
		const gr = grid.getBoundingClientRect();
		const cr = cell.getBoundingClientRect();
		if (!gr.width || !gr.height) return { x: 0.5, y: 0.5 };
		return {
			x: (cr.left + cr.width / 2 - gr.left) / gr.width,
			y: (cr.top + cr.height / 2 - gr.top) / gr.height
		};
	});
</script>

<Tooltip
	open={ctx.tooltip !== null && dismissed !== tipKey}
	onOpenChange={(open) => {
		if (!open) dismissed = tipKey;
	}}
	id={ctx.tooltipId}
>
	<TooltipAnchor el={ctx.gridEl} />
	<TooltipContent {anchorPoint} class={cn('flex flex-wrap items-center gap-1.5', className)}>
		{#if ctx.tooltip}
			{#if children}
				{@render children(ctx.tooltip)}
			{:else}
				<span class="inline-flex items-center gap-1 font-mono tabular-nums">
					<NumberTicker
						value={ctx.tooltip.days > 1 ? ctx.tooltip.total : ctx.tooltip.count}
						duration={0.35}
						startOnView={false}
					/>
					{ctx.unit}
				</span>
				<span class="text-muted-foreground">
					{ctx.tooltip.days > 1 && ctx.tooltip.startDate && ctx.tooltip.endDate
						? ctx.t('range', {
								start: ctx.formats.range.format(ctx.tooltip.startDate),
								end: ctx.formats.range.format(ctx.tooltip.endDate)
							})
						: ctx.formats.day.format(ctx.tooltip.date)}
				</span>
				{#if ctx.tooltip.days > 1}
					<span class="text-muted-foreground">{ctx.t('days', { days: ctx.tooltip.days })}</span>
				{/if}
			{/if}
		{/if}
	</TooltipContent>
</Tooltip>
