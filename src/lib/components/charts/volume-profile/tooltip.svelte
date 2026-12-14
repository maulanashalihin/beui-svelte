<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { VolumeProfileRowData } from './context.svelte';

	export interface VolumeProfileTooltipProps {
		children?: Snippet<[VolumeProfileRowData]>;
		/** Classes merged onto the tooltip panel. */
		class?: string;
		/** Side of the hovered row the tooltip opens on. Default: "top" */
		side?: 'top' | 'right' | 'bottom' | 'left';
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getVolumeProfile } from './context.svelte';

	let { children, class: className, side = 'top' }: VolumeProfileTooltipProps = $props();

	const ctx = getVolumeProfile('VolumeProfileTooltip');
	const active = $derived(ctx.active);
	const anchorPoint = $derived({
		x: active ? Math.max(0.1, active.proportion / 2) : 0.5,
		y: active?.center ?? 0.5
	});
</script>

{#if ctx.rows.length}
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
						<span class="inline-flex items-center gap-1 font-medium tabular-nums">
							<NumberTicker
								value={active.priceLow}
								format={() => ctx.formatPrice(active.priceLow)}
								startOnView={false}
								duration={0.2}
								stagger={0}
								class="font-mono"
							/>
							<span>–</span>
							<NumberTicker
								value={active.priceHigh}
								format={() => ctx.formatPrice(active.priceHigh)}
								startOnView={false}
								duration={0.2}
								stagger={0}
								class="font-mono"
							/>
						</span>
						<span class="inline-flex flex-wrap items-center gap-1">
							<NumberTicker
								value={active.volume}
								format={() => ctx.formatVolume(active.volume)}
								startOnView={false}
								duration={0.2}
								stagger={0}
								class="font-mono"
							/>
							{ctx.unit}
							<span class="inline-flex items-center gap-1 text-muted-foreground">
								<span>·</span>
								<NumberTicker
									value={active.share * 100}
									format={() => `${(active.share * 100).toFixed(1)}%`}
									startOnView={false}
									duration={0.2}
									stagger={0}
									class="font-mono"
								/>
							</span>
						</span>
						{#if active.isPoc || active.inValueArea}
							<span class="text-muted-foreground">
								{active.isPoc ? ctx.t('poc') : ctx.t('inside')}
							</span>
						{/if}
					</span>
				{/if}
			{/if}
		</TooltipContent>
	</Tooltip>
{/if}
