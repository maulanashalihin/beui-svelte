<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ReturnsCalendarTooltipData } from './types';

	export interface ReturnsCalendarTooltipProps {
		children?: Snippet<[ReturnsCalendarTooltipData]>;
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
	import { getReturnsCalendar } from './context.svelte';
	import type { ReturnsCalendarCell } from './types';
	import { DOWN, ink, UP } from './utils';

	let { children, class: className }: ReturnsCalendarTooltipProps = $props();

	const ctx = getReturnsCalendar('ReturnsCalendarTooltip');
	let dismissed = $state<ReturnsCalendarCell | null>(null);
	const tipKey = $derived(ctx.tip ? `${ctx.tip.y}-${ctx.tip.m}` : null);
	const isDismissed = $derived(
		dismissed !== null && tipKey !== null && dismissed.y === ctx.tip?.y && dismissed.m === ctx.tip?.m
	);
	const anchorPoint = $derived.by(() => {
		const grid = ctx.gridEl;
		const tip = ctx.tip;
		void ctx.gridWidth;
		void ctx.gridHeight;
		if (!grid || !tip) return { x: 0.5, y: 0.5 };
		const cell = grid.querySelector<HTMLElement>(`[data-return-cell="${tip.y}-${tip.m}"]`);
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
	open={ctx.tip !== null && !isDismissed}
	onOpenChange={(open) => {
		if (!open) dismissed = ctx.tip;
	}}
	id={ctx.tooltipId}
>
	<TooltipAnchor el={ctx.gridEl} />
	<TooltipContent {anchorPoint} class={cn('flex items-center gap-1.5', className)}>
		{#if ctx.tip}
			{@const data = { label: ctx.tipLabel, value: ctx.tipValue, note: ctx.tipNote }}
			{#if children}
				{@render children(data)}
			{:else}
				<span class="text-muted-foreground">{ctx.tipLabel}</span>
				<span
					class="inline-flex items-center font-mono tabular-nums"
					style="color: {ink(ctx.tipValue >= 0 ? UP : DOWN)};"
				>
					<NumberTicker
						value={Math.round(Math.abs(ctx.tipValue) * 10)}
						format={(v) => (v / 10).toFixed(1)}
						prefix={ctx.tipValue >= 0 ? '+' : '−'}
						suffix="%"
						duration={0.35}
						startOnView={false}
					/>
				</span>
				{#if ctx.tipNote}
					<span class="text-muted-foreground">{ctx.tipNote}</span>
				{/if}
			{/if}
		{/if}
	</TooltipContent>
</Tooltip>
