<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TreemapItem } from './model';

	export interface TreemapTooltipProps {
		/** Classes merged onto the tooltip surface. */
		class?: string;
		/** Side of the hovered tile the tooltip opens on. Default: "top" */
		side?: 'top' | 'right' | 'bottom' | 'left';
		children?: Snippet<[TreemapItem]>;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getTreemap } from './context.svelte';

	let { class: className, side = 'top', children }: TreemapTooltipProps = $props();

	const ctx = getTreemap('TreemapTooltip');
	const active = $derived(ctx.active);
	const anchorPoint = $derived({
		x: active ? (active.x + active.width / 2) / ctx.size.width : 0.5,
		y: active ? (active.y + active.height / 2) / ctx.size.height : 0.5
	});
</script>

{#if ctx.tiles.length}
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
				{:else}
					<span class="flex flex-col gap-1.5 text-xs">
						{#if active.path.length > 1}
							<span class="text-muted-foreground">{active.path.slice(0, -1).join(' / ')}</span>
						{/if}
						<span class="font-medium">{active.label}</span>
						<span class="inline-flex items-center gap-2 font-mono tabular-nums">
							<NumberTicker
								value={active.value}
								format={() => ctx.formatValue(active.value)}
								startOnView={false}
								duration={0.2}
								stagger={0}
							/>
							<span class="text-muted-foreground">·</span>
							<NumberTicker
								value={active.share * 100}
								format={() => `${(active.share * 100).toFixed(1)}%`}
								startOnView={false}
								duration={0.2}
								stagger={0}
								class="text-muted-foreground"
							/>
						</span>
						{#if active.description}
							<span class="text-muted-foreground">{active.description}</span>
						{/if}
					</span>
				{/if}
			{/if}
		</TooltipContent>
	</Tooltip>
{/if}
