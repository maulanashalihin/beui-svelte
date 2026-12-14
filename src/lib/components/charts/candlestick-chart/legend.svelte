<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Candle } from './context.svelte';

	export interface CandlestickChartLegendProps {
		/** Custom readout. Receives the crosshair candle, or the latest one. */
		children?: Snippet<[Candle, number]>;
		/** Classes merged onto the readout. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getCandlestickChart } from './context.svelte';

	let { children, class: className }: CandlestickChartLegendProps = $props();

	const ctx = getCandlestickChart('CandlestickChartLegend');
	const candle = $derived(ctx.active !== null ? ctx.candles[ctx.active] : ctx.candles.at(-1));
	const change = $derived(candle && candle.open ? ((candle.close - candle.open) / candle.open) * 100 : 0);
	const tone = $derived(
		change >= 0
			? 'text-emerald-600 dark:text-emerald-400'
			: 'text-rose-600 dark:text-rose-400'
	);
</script>

{#if candle}
	{#if children}
		{@render children(candle, change)}
	{:else}
		{@const items = [
			['open', ctx.formatPrice(candle.open)],
			['high', ctx.formatPrice(candle.high)],
			['low', ctx.formatPrice(candle.low)],
			['close', ctx.formatPrice(candle.close)],
			['volume', ctx.formatVolume(candle.volume)]
		] as const}
		<dl
			class={cn(
				'flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums',
				className
			)}
		>
			<dt class="sr-only">{ctx.t('candle')}</dt>
			<dd class="text-muted-foreground">{candle.label}</dd>
			{#each items as [term, value] (term)}
				<div class="flex gap-1">
					<dt class="text-muted-foreground">{ctx.t(term)}</dt>
					<dd class={term === 'volume' ? undefined : tone}>{value}</dd>
				</div>
			{/each}
			<dd class={tone}>
				{change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(2)}%
			</dd>
		</dl>
	{/if}
{/if}
