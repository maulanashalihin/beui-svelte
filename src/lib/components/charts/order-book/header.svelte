<script lang="ts" module>
	export interface OrderBookHeaderProps {
		/** Classes merged onto the header row. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getOrderBook } from './context.svelte';

	let { class: className }: OrderBookHeaderProps = $props();

	const ctx = getOrderBook('OrderBookHeader');
</script>

<div
	aria-hidden="true"
	class={cn(
		'grid grid-cols-3 py-3 text-[11px] uppercase tracking-wider text-muted-foreground',
		className
	)}
>
	<span class="px-4">
		{ctx.t('price')}{ctx.quoteSymbol && ` (${ctx.quoteSymbol})`}
	</span>
	<span class="px-4 text-right">
		{ctx.t('size')}{ctx.baseSymbol && ` (${ctx.baseSymbol})`}
	</span>
	<span class="px-4 text-right">{ctx.t('total')}</span>
</div>
