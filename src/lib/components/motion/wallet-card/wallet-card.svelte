<script lang="ts" module>
	import { walletCardMessages, type WalletCardMessages } from './messages';
	import type {
		WalletAccount,
		WalletCardProps as WalletCardBaseProps
	} from './types';

	export { type WalletCardMessages, walletCardMessages };
	export type { WalletAccount };

	export interface WalletCardProps
		extends Omit<WalletCardBaseProps, 'class'> {
		/** Override any built-in string. */
		labels?: Partial<WalletCardMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Bell, Eye, EyeOff } from 'lucide-svelte';
	import ActionSwapText from '../action-swap/action-swap-text.svelte';
	import Button from '../button/button-base.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import AccountSwitcher from './account-switcher.svelte';
	import WalletActions from './actions.svelte';
	import BalanceDelta from './balance-delta.svelte';
	import SearchBar from './search-bar.svelte';

	let {
		accounts,
		accountId: accountIdProp = $bindable(),
		defaultAccountId,
		onAccountChange,
		balance,
		balancePrefix = '$',
		defaultChange,
		defaultBalanceHidden = false,
		onSend,
		onDeposit,
		onSwap,
		onBuy,
		searchPlaceholder,
		searchRecent,
		onSearchChange,
		onSearchSubmit,
		hasNotifications = false,
		onNotifications,
		labels,
		class: className
	}: WalletCardProps = $props();

	const t = useMessages('walletCard', walletCardMessages, () => labels);

	let internalAccountId = $state<string | undefined>(
		untrack(() => defaultAccountId ?? accounts[0]?.id)
	);
	let balanceHidden = $state(untrack(() => defaultBalanceHidden));

	const shownBalance = $derived(
		`${balancePrefix}${balance.toLocaleString(undefined, {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		})}`
	);
	const maskedBalance = '*'.repeat(7);
	const activeAccountId = $derived(
		accountIdProp === undefined ? internalAccountId : accountIdProp
	);
	const activeAccount = $derived(
		accounts.find((a) => a.id === activeAccountId) ?? accounts[0]
	);

	function handleAccountChange(id: string) {
		if (accountIdProp === undefined) internalAccountId = id;
		else accountIdProp = id;
		onAccountChange?.(id);
	}
</script>

<!--
	Composed wallet overview card: an account switcher whose trigger morphs open
	into a full-width panel, a search icon that morphs into a search bar, a
	rolling balance with a transient change indicator, and Send / Deposit
	actions. Actions and search are plain callbacks - the resulting flow is left
	to the consumer.
-->
<div
	class={cn(
		'relative w-full max-w-xs overflow-hidden rounded-4xl border border-border p-6',
		className
	)}
>
	<!-- relative anchor so the switcher + search panels span the whole row -->
	<div class="relative flex items-center justify-between gap-2">
		<AccountSwitcher
			{accounts}
			{activeAccount}
			onSelect={handleAccountChange}
			{labels}
		/>

		<div class="flex shrink-0 items-center gap-1">
			<SearchBar
				placeholder={searchPlaceholder}
				recent={searchRecent}
				onChange={onSearchChange}
				onSubmit={onSearchSubmit}
				{labels}
			/>
			<Button
				variant="ghost"
				size="icon"
				onclick={onNotifications}
				aria-label={t('notifications')}
				class="relative"
			>
				<Bell class="h-4 w-4" />
				{#if hasNotifications}
					<span class="absolute top-1.5 right-1.5 flex h-2 w-2">
						<span
							class="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60"
						></span>
						<span
							class="relative inline-flex h-2 w-2 rounded-full bg-primary"
						></span>
					</span>
				{/if}
			</Button>
		</div>
	</div>

	<div class="mt-8 flex flex-col items-center text-center">
		<div class="flex items-center gap-1.5">
			<p class="text-xs text-muted-foreground">{t('balance')}</p>
			<button
				type="button"
				onclick={() => (balanceHidden = !balanceHidden)}
				aria-label={t(balanceHidden ? 'showBalance' : 'hideBalance')}
				aria-pressed={balanceHidden}
				class="text-muted-foreground outline-none transition-colors hover:text-foreground"
			>
				{#if balanceHidden}
					<EyeOff class="h-3.5 w-3.5" />
				{:else}
					<Eye class="h-3.5 w-3.5" />
				{/if}
			</button>
		</div>
		<!-- One ActionSwapText swaps the number and the asterisk mask with a
		     per-letter cascade - same baseline, no overlap or layout shift. -->
		<ActionSwapText
			value={balanceHidden ? 'hidden' : shownBalance}
			animation="cascade"
			text={balanceHidden ? maskedBalance : shownBalance}
			class="text-3xl font-semibold text-foreground"
		/>
		{#if balanceHidden}
			<div class="mt-2 flex h-7 items-center justify-center">
				<span
					class="translate-y-[3px] text-sm leading-none font-medium tracking-[0.3em] text-muted-foreground"
				>
					*****
				</span>
			</div>
		{:else}
			<BalanceDelta {balance} initialChange={defaultChange} prefix={balancePrefix} />
		{/if}
	</div>

	<div class="mt-8">
		<WalletActions {onSend} {onDeposit} {onSwap} {onBuy} {labels} />
	</div>
</div>
