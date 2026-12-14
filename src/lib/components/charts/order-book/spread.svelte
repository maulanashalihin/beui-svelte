<script lang="ts" module>
	export interface OrderBookSpreadProps {
		/** Classes merged onto the spread bar. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getOrderBook } from './context.svelte';

	let { class: className }: OrderBookSpreadProps = $props();

	const ctx = getOrderBook('OrderBookSpread');
</script>

<div
	class={cn(
		'my-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-y border-border bg-muted/40 px-4 py-3',
		className
	)}
>
	<span class="text-base font-medium tracking-tight">
		<span class="sr-only">{ctx.t('referencePrice')} </span>
		{ctx.price == null ? '–' : ctx.formatPrice(ctx.price)}
	</span>
	<span class="text-[11px] text-muted-foreground">
		{ctx.spread == null || ctx.midpoint == null
			? ctx.t('spreadUnavailable')
			: ctx.spread < 0
				? ctx.t('crossedBook')
				: ctx.t('spread', {
						spread: ctx.formatPrice(ctx.spread),
						percent: ((ctx.spread / ctx.midpoint) * 100).toFixed(3)
					})}
	</span>
</div>
