<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { SankeyActive } from './context.svelte';

	export interface SankeyChartTooltipProps {
		/** Classes merged onto the tooltip panel. */
		class?: string;
		/** Preferred side for the tooltip. Default: "top" */
		side?: 'top' | 'right' | 'bottom' | 'left';
		/** Custom content for the highlighted node or flow. */
		children?: Snippet<[SankeyActive]>;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getSankeyChart } from './context.svelte';

	let { class: className, side = 'top', children }: SankeyChartTooltipProps = $props();

	const ctx = getSankeyChart('SankeyChartTooltip');
	const MAX_FLOWS = 4;

	const active = $derived(ctx.active);
	const point = $derived(
		active?.type === 'node'
			? { x: (active.node.x0 + active.node.x1) / 2, y: active.node.y0 }
			: active?.type === 'link'
				? { x: (active.link.x0 + active.link.x1) / 2, y: (active.link.y0 + active.link.y1) / 2 }
				: { x: ctx.size.width / 2, y: ctx.size.height / 2 }
	);
	const anchorPoint = $derived({ x: point.x / ctx.size.width, y: point.y / ctx.size.height });
	const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
	const shareParts = $derived(
		active?.type === 'link'
			? ctx.t('linkShare', { source: active.link.source.label }).split('{share}')
			: []
	);
</script>

{#if ctx.nodes.length}
	<Tooltip
		id={ctx.tooltipId}
		open={ctx.tooltipOpen && active !== null}
		onOpenChange={(open) => ctx.setTooltipOpen(open)}
		followCursor
	>
		<TooltipAnchor el={ctx.plotEl} />
		<TooltipContent {side} {anchorPoint} class={cn('max-w-64', className)}>
			{#if active}
				{#if children}
					{@render children(active)}
				{:else if active.type === 'node'}
					<span class="flex flex-col gap-1.5 text-xs">
						<span class="inline-flex items-center gap-2 font-medium">
							<span
								aria-hidden="true"
								class="size-2 rounded-full"
								style="background-color: {active.node.color}"
							></span>
							{active.node.label}
						</span>
						<span class="font-mono tabular-nums">
							<NumberTicker
								value={active.node.value}
								format={() => ctx.formatValue(active.node.value)}
								startOnView={false}
								duration={0.2}
								stagger={0}
							/>
						</span>
						{#if active.node.inValue && active.node.outValue}
							<span class="font-mono text-muted-foreground tabular-nums">
								{ctx.t('tooltipFlows', {
									in: ctx.formatValue(active.node.inValue),
									out: ctx.formatValue(active.node.outValue)
								})}
							</span>
						{/if}
						{#each ['in', 'out'] as direction (direction)}
							{@const own = ctx.links
								.filter((l) =>
									direction === 'in' ? l.target === active.node : l.source === active.node
								)
								.sort((a, b) => b.value - a.value)}
							{#if own.length}
								<span class="flex flex-col gap-0.5">
									<span class="text-muted-foreground">
										{direction === 'in' ? ctx.t('from') : ctx.t('to')}
									</span>
									{#each own.slice(0, MAX_FLOWS) as l (l.id)}
										<span class="flex items-center justify-between gap-3">
											<span class="truncate">
												{direction === 'in' ? l.source.label : l.target.label}
											</span>
											<span class="shrink-0 font-mono text-muted-foreground tabular-nums">
												{ctx.formatValue(l.value)}
											</span>
										</span>
									{/each}
									{#if own.length > MAX_FLOWS}
										<span class="text-muted-foreground">
											{ctx.t('more', { count: own.length - MAX_FLOWS })}
										</span>
									{/if}
								</span>
							{/if}
						{/each}
						{#if active.node.description}
							<span class="text-muted-foreground">{active.node.description}</span>
						{/if}
					</span>
				{:else}
					<span class="flex flex-col gap-1.5 text-xs">
						<span class="font-medium">
							{active.link.source.label} → {active.link.target.label}
						</span>
						<span class="inline-flex items-center gap-2 font-mono tabular-nums">
							<NumberTicker
								value={active.link.value}
								format={() => ctx.formatValue(active.link.value)}
								startOnView={false}
								duration={0.2}
								stagger={0}
							/>
							<span class="text-muted-foreground">·</span>
							<span class="text-muted-foreground">
								{shareParts[0] ?? ''}
								<NumberTicker
									value={active.link.share}
									format={percent}
									startOnView={false}
									duration={0.2}
									stagger={0}
								/>
								{shareParts[1] ?? ''}
							</span>
						</span>
					</span>
				{/if}
			{/if}
		</TooltipContent>
	</Tooltip>
{/if}
