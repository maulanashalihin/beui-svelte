<script lang="ts" module>
	import { CHAINS, TOKENS } from './data';
	import { swapMessages, type SwapMessages } from './messages';
	import type { Chain, Token as SwapToken, TokenSide } from './types';

	export { swapMessages, type SwapMessages };
	export type { Chain, TokenSide };
	export type { SwapToken as Token };
	export { SWAP_DRAWER_EASE } from './constants';

	export interface MultiChainSwapProps {
		/** Networks the token picker groups tokens by. Default: a built-in demo list. */
		chains?: Chain[];
		/** Tokens offered in the picker, each tied to a chain. Default: a built-in demo list. */
		tokens?: SwapToken[];
		/** Id of the token to sell at first. Default: "eth-eth" */
		defaultFromId?: string;
		/** Id of the token to buy at first. Default: "sol-sol" */
		defaultToId?: string;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Settings } from 'lucide-svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import ActionButton from './action-button.svelte';
	import DestinationRow from './destination-row.svelte';
	import Field from './field.svelte';
	import FlipButton from './flip-button.svelte';
	import QuoteRow from './quote-row.svelte';
	import TokenPicker from './token-picker.svelte';
	import type { TokenSide as Side } from './types';
	import { formatAmount } from './utils';

	let {
		chains = CHAINS,
		tokens = TOKENS,
		defaultFromId = 'eth-eth',
		defaultToId = 'sol-sol',
		labels,
		class: className
	}: MultiChainSwapProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);

	let fromId = $state(untrack(() => defaultFromId));
	let toId = $state(untrack(() => defaultToId));
	let amount = $state('1');
	let flipRot = $state(0);
	let quoting = $state(false);
	let picking = $state<Side | null>(null);
	let showDest = $state(false);
	let destAddress = $state('');

	function findToken(list: SwapToken[], id: string): SwapToken {
		const token = list.find((entry) => entry.id === id);
		if (!token) throw new Error(`Unknown token id: ${id}`);
		return token;
	}

	function findChain(list: Chain[], id: string): Chain {
		const chain = list.find((entry) => entry.id === id);
		if (!chain) throw new Error(`Unknown chain id: ${id}`);
		return chain;
	}

	const from = $derived(findToken(tokens, fromId));
	const to = $derived(findToken(tokens, toId));
	const fromChain = $derived(findChain(chains, from.chainId));
	const toChain = $derived(findChain(chains, to.chainId));

	const numericAmount = $derived(Number(amount) || 0);
	const quoteKey = $derived(`${numericAmount}:${fromId}:${toId}`);
	const rate = $derived(!from.usd || !to.usd ? 1 : from.usd / to.usd);
	const toAmount = $derived(numericAmount * rate);

	$effect(() => {
		// Never falsy. Reading it keeps the token pair a dependency, so a new
		// pair requotes.
		if (!quoteKey) return;
		if (numericAmount === 0) {
			quoting = false;
			return;
		}
		quoting = true;
		const idTimer = setTimeout(() => (quoting = false), 450);
		return () => clearTimeout(idTimer);
	});

	function flip() {
		flipRot += 180;
		const currentFrom = fromId;
		const currentTo = toId;
		fromId = currentTo;
		toId = currentFrom;
	}

	function pickToken(id: string) {
		if (!picking) return;

		if (picking === 'from') {
			if (id === toId) toId = fromId;
			fromId = id;
		} else {
			if (id === fromId) fromId = toId;
			toId = id;
		}

		picking = null;
	}
</script>

<div
	class={cn(
		'relative isolate w-full max-w-[420px] overflow-hidden rounded-3xl',
		'border border-border/20 bg-card',
		className
	)}
>
	<div
		class="flex h-12 items-center justify-between border-b border-border/50 px-3"
	>
		<span class="px-2 text-sm font-medium tracking-tight text-foreground">
			{t('title')}
		</span>
		<button
			type="button"
			aria-label={t('settings')}
			class="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-transform hover:bg-muted/60 hover:text-foreground active:scale-[0.97]"
		>
			<Settings class="h-4 w-4" />
		</button>
	</div>

	<div class="flex flex-col gap-1.5 p-4">
		<Field
			side="from"
			token={from}
			chain={fromChain}
			amount={amount}
			onAmount={(value) => (amount = value)}
			editable
			quoting={false}
			onOpenPicker={() => (picking = 'from')}
			{labels}
		/>

		<FlipButton rotation={flipRot} onClick={flip} {labels} />

		<Field
			side="to"
			token={to}
			chain={toChain}
			amount={toAmount > 0 ? formatAmount(toAmount) : ''}
			editable={false}
			{quoting}
			onOpenPicker={() => (picking = 'to')}
			{labels}
		/>

		<QuoteRow
			{from}
			{to}
			{rate}
			fee={0.42}
			slippage={0.5}
			eta="≈ 24s"
			{quoting}
			{labels}
		/>

		<DestinationRow
			show={showDest}
			onToggle={() => {
				if (showDest) destAddress = '';
				showDest = !showDest;
			}}
			address={destAddress}
			onAddress={(value) => (destAddress = value)}
			{labels}
		/>

		<ActionButton
			{from}
			{to}
			amount={numericAmount}
			{destAddress}
			{labels}
		/>
	</div>

	<TokenPicker
		open={picking !== null}
		side={picking}
		{chains}
		{tokens}
		selectedId={picking === 'from' ? fromId : toId}
		onPick={pickToken}
		onClose={() => (picking = null)}
		{labels}
	/>
</div>
