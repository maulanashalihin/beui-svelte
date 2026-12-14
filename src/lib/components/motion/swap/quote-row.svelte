<script lang="ts" module>
	import { swapMessages, type SwapMessages } from './messages';
	import type { Token } from './types';

	export interface QuoteRowProps {
		/** Token being sold; its symbol names the rate row. */
		from: Token;
		/** Token being bought; its symbol names the rate row. */
		to: Token;
		/** `from` units per 1 `from` token, quoted as `1 FROM ≈ rate TO`. */
		rate: number;
		/** Network fee in USD, shown to two decimals. */
		fee: number;
		/** Slippage tolerance as a percentage number. */
		slippage: number;
		/** Estimated settlement time, shown verbatim. */
		eta: string;
		/** Whether a requote is running; swaps the rate for a spinner. */
		quoting: boolean;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Loader2 } from 'lucide-svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import { formatAmount } from './utils';

	let {
		from,
		to,
		rate,
		fee,
		slippage,
		eta,
		quoting,
		labels,
		class: className
	}: QuoteRowProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
</script>

<div
	class={cn(
		'mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-2xl border border-border/50 bg-background/40 px-3.5 py-2.5 text-[11px]',
		className
	)}
>
	<span class="text-muted-foreground">{t('rate')}</span>
	<span class="text-right text-foreground tabular-nums">
		{#if quoting}
			<Loader2 class="ml-auto inline h-3 w-3 animate-spin text-muted-foreground" />
		{:else}
			1 {from.symbol} ≈ {formatAmount(rate)}
			{to.symbol}
		{/if}
	</span>
	<span class="text-muted-foreground">{t('networkFee')}</span>
	<span class="text-right text-foreground tabular-nums">${fee.toFixed(2)}</span>
	<span class="text-muted-foreground">{t('slippage')}</span>
	<span class="text-right text-foreground tabular-nums">{slippage.toFixed(2)}%</span>
	<span class="text-muted-foreground">{t('eta')}</span>
	<span class="text-right text-foreground">{eta}</span>
</div>
