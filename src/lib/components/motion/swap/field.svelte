<script lang="ts" module>
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { swapMessages, type SwapMessages } from './messages';
	import type { Chain, Token, TokenSide } from './types';

	export interface FieldProps {
		/** Which side of the swap this field is. Drives the "You pay" / "You get" label. */
		side: TokenSide;
		/** Token shown on the picker button and valued in USD. */
		token: Token;
		/** Chain the token lives on, shown under the amount and on the token dot. */
		chain: Chain;
		/** Amount text. The editable side owns the raw input; the other side renders the quote. */
		amount: string;
		/** Called with the sanitized amount on every edit. Omit on the read-only side. */
		onAmount?: (value: string) => void;
		/** Whether the amount is an editable input rather than a quoted readout. */
		editable: boolean;
		/** Whether the quoted amount is being refreshed; blurs the figure and shows a spinner. */
		quoting: boolean;
		/** Called when the token button is pressed. */
		onOpenPicker: () => void;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function spinnerTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 140,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.85 + 0.15 * t})`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { ChevronDown, Loader2, Wallet } from 'lucide-svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import TokenDot from './token-dot.svelte';
	import { formatAmount, sanitizeAmount } from './utils';

	let {
		side,
		token,
		chain,
		amount,
		onAmount,
		editable,
		quoting,
		onOpenPicker,
		labels,
		class: className
	}: FieldProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
	const reduce = useReducedMotion();
	const id = untrack(() => `beui-swap-field-${Math.random().toString(36).slice(2, 10)}`);

	const usdValue = $derived((Number(amount) || 0) * (token.usd ?? 0));

	// The quoted figure softens while a requote runs, so a stale number never
	// reads as fresh.
	const quoteBlur = new Tween(0, { duration: 180, easing: easeOut });
	$effect(() => {
		quoteBlur.target = quoting ? 1 : 0;
	});
</script>

<div
	class={cn('relative rounded-2xl border border-border/50 bg-background/40 p-3.5', className)}
>
	<label
		for={id}
		class="mb-2 block text-[11px] font-medium tracking-wider text-muted-foreground uppercase"
	>
		{side === 'from' ? t('youPay') : t('youGet')}
	</label>

	<div class="flex items-center justify-between gap-3">
		<div class="min-w-0 flex-1">
			{#if editable}
				<input
					{id}
					inputmode="decimal"
					value={amount}
					oninput={(event) => onAmount?.(sanitizeAmount(event.currentTarget.value))}
					placeholder="0"
					class="w-full bg-transparent text-2xl font-medium tracking-tight text-foreground tabular-nums outline-none placeholder:text-muted-foreground/60"
				/>
			{:else}
				<div
					class="flex h-9 items-center gap-2 text-2xl font-medium tracking-tight tabular-nums"
				>
					<span
						class="text-foreground"
						style="opacity: {1 - 0.45 * quoteBlur.current}; filter: blur({2 *
							quoteBlur.current}px);"
					>
						{amount || '0'}
					</span>
					{#if quoting}
						<span transition:spinnerTransition={{ reduce: reduce.current }}>
							<Loader2 class="h-4 w-4 animate-spin text-muted-foreground" />
						</span>
					{/if}
				</div>
			{/if}
			<p class="mt-1 text-[11px] text-muted-foreground tabular-nums">
				≈ ${formatAmount(usdValue, 2)}
			</p>
		</div>

		<button
			type="button"
			onclick={onOpenPicker}
			class="group inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card pr-2.5 pl-1 text-sm font-medium text-foreground transition-transform hover:border-border active:scale-[0.97]"
		>
			<TokenDot {token} {chain} />
			<span>{token.symbol}</span>
			<ChevronDown class="h-3.5 w-3.5 text-muted-foreground" />
		</button>
	</div>

	<div class="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
		<span class="inline-flex items-center gap-1">
			<Wallet class="h-3 w-3" />
			<span class="tabular-nums">
				{token.balance ? formatAmount(token.balance) : '0.00'}
			</span>
			<span>· {chain.name}</span>
		</span>
		{#if side === 'from' && token.balance}
			<button
				type="button"
				onclick={() => onAmount?.(String(token.balance))}
				class="rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase hover:bg-muted/60 hover:text-foreground"
			>
				{t('max')}
			</button>
		{/if}
	</div>
</div>
