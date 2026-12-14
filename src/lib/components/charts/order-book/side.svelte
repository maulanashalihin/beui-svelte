<script lang="ts" module>
	export interface OrderBookSideProps {
		/** Which levels the table lists: bids, or asks with the best ask last. */
		side: 'bid' | 'ask';
		/** Classes merged onto the table. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getOrderBook } from './context.svelte';
	import OrderBookDepthRow from './depth-row.svelte';

	let { side, class: className }: OrderBookSideProps = $props();

	const ctx = getOrderBook('OrderBookSide');
	const rows = $derived(side === 'ask' ? [...ctx.asks].reverse() : ctx.bids);
	const color = $derived(
		side === 'ask' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
	);
</script>

<table
	aria-label={side === 'ask' ? ctx.t('asksTable') : ctx.t('bidsTable')}
	class={cn('w-full table-fixed border-separate border-spacing-0', className)}
>
	<thead class="sr-only">
		<tr>
			<th scope="col">
				{ctx.t('price')} {ctx.quoteSymbol}
			</th>
			<th scope="col">
				{ctx.t('size')} {ctx.baseSymbol}
			</th>
			<th scope="col">
				{ctx.t('cumulativeTotal')} {ctx.baseSymbol}
			</th>
		</tr>
	</thead>
	<tbody onpointerleave={() => ctx.setActiveLevel(null)}>
		{#if rows.length === 0}
			<tr>
				<td colspan="3" class="px-4 py-6 text-center text-muted-foreground">
					{side === 'ask' ? ctx.t('noAsks') : ctx.t('noBids')}
				</td>
			</tr>
		{:else}
			{#each rows as row, index (row.price)}
				{@const depthIndex = side === 'ask' ? rows.length - 1 - index : index}
				<OrderBookDepthRow
					{row}
					inRange={ctx.active?.side === side && depthIndex <= ctx.active.index}
					onInspect={(inspect) =>
						ctx.setActiveLevel(inspect ? { side, price: row.price } : null)}
					onSelect={ctx.onLevelSelect ? () => ctx.onLevelSelect?.(row, side) : undefined}
					fraction={ctx.maxTotal ? row.total / ctx.maxTotal : 0}
					entranceIndex={depthIndex}
					{color}
					formatPrice={ctx.formatPrice}
					formatSize={ctx.formatSize}
					reduce={ctx.reduce}
				/>
			{/each}
		{/if}
	</tbody>
</table>
