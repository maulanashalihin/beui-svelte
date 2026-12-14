<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { FanOverlay } from './context.svelte';

	export interface PriceTargetFanTooltipProps {
		children?: Snippet<[FanOverlay]>;
		/** Classes merged onto the tooltip surface. */
		class?: string;
	}
</script>

<script lang="ts">
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getPriceTargetFan } from './context.svelte';
	import { H, ink, W } from './utils';

	let { children, class: className }: PriceTargetFanTooltipProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanTooltip');
	let dismissed = $state<FanOverlay | null>(null);
	const overlay = $derived(ctx.overlay);
	const isDismissed = $derived(dismissed !== null && dismissed === overlay);
	const anchorPoint = $derived({ x: (overlay?.px ?? 0) / W, y: (overlay?.py ?? 0) / H });
</script>

<Tooltip
	open={overlay !== null && !isDismissed}
	onOpenChange={(open) => {
		if (!open) dismissed = overlay;
	}}
	id={ctx.tooltipId}
>
	<TooltipAnchor el={ctx.svgEl} />
	<TooltipContent {anchorPoint} class={cn('w-[148px]', className)}>
		{#if overlay}
			{#if children}
				{@render children(overlay)}
			{:else}
				<span class="block text-[11px] text-muted-foreground">{overlay.title}</span>
				<span class="mt-1.5 flex flex-col gap-1">
					{#each overlay.metrics as metric (metric.label)}
						<span class="flex items-center justify-between gap-3 text-xs">
							<span class="font-medium text-foreground">{metric.label}</span>
							<span class="font-mono tabular-nums text-foreground">{metric.value}</span>
						</span>
					{/each}
				</span>
				{#if overlay.accent}
					<span
						class="mt-1.5 flex items-center justify-between gap-3 border-t border-border pt-1.5 text-xs"
					>
						<span class="font-medium text-foreground">{overlay.accent.label}</span>
						<span class="font-mono tabular-nums" style="color: {ink(overlay.accent.color)};">
							{overlay.accent.value}
						</span>
					</span>
				{/if}
			{/if}
		{/if}
	</TooltipContent>
</Tooltip>
