<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { DepthSummary } from './model';

	export interface OrderBookDepthSummaryProps {
		/** Shown while no level is inspected. Default: "Hover a level to see the cost of filling up to it" */
		placeholder?: Snippet;
		/** Custom readout for the inspected levels. */
		children?: Snippet<[DepthSummary]>;
		/** Classes merged onto the summary paragraph. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getOrderBook } from './context.svelte';

	let { placeholder, children, class: className }: OrderBookDepthSummaryProps = $props();

	const ctx = getOrderBook('OrderBookDepthSummary');
</script>

<p
	aria-live="polite"
	class={cn(
		'flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-muted-foreground',
		className
	)}
>
	{#if !ctx.summary}
		<span class="font-sans">
			{#if placeholder}
				{@render placeholder()}
			{:else}
				{ctx.t('depthPlaceholder')}
			{/if}
		</span>
	{:else if children}
		{@render children(ctx.summary)}
	{:else}
		<span>
			{ctx.t('average')} <span class="text-foreground">{ctx.formatPrice(ctx.summary.averagePrice)}</span>
		</span>
		<span>
			<span class="text-foreground">
				{ctx.formatSize(ctx.summary.size)}{ctx.baseSymbol && ` ${ctx.baseSymbol}`}
			</span>
			{' · '}
			{ctx.formatPrice(ctx.summary.quote)}{ctx.quoteSymbol && ` ${ctx.quoteSymbol}`}
		</span>
	{/if}
</p>
