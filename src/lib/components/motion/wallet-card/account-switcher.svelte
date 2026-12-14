<script lang="ts" module>
	import { easeOut } from '../../../easing';
	import { HEAD, ITEM_STAGGER_MS, LIST_DELAY_MS } from './constants';
	import { walletCardMessages, type WalletCardMessages } from './messages';
	import type { WalletAccount } from './types';

	export interface AccountSwitcherProps {
		/** Accounts listed in the switcher. */
		accounts: WalletAccount[];
		/** The account shown on the trigger and marked selected. */
		activeAccount: WalletAccount | undefined;
		/** Called with the account id when the user picks an account. */
		onSelect: (id: string) => void;
		/** Override any built-in string. */
		labels?: Partial<WalletCardMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function itemIn(
		_node: HTMLElement,
		params: { delay: number; reduce: boolean }
	) {
		return {
			delay: params.delay,
			duration: params.reduce ? 0 : 200,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -6}px); filter: blur(${(1 - t) * 3}px)`
		};
	}

	const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
</script>

<script lang="ts">
	import { Check, ChevronDown } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import AccountAvatar from './account-avatar.svelte';
	import { MORPH } from './constants';
	import WalletCopyButton from './copy-button.svelte';
	import { truncateAddress } from './utils';

	let {
		accounts,
		activeAccount,
		onSelect,
		labels,
		class: className
	}: AccountSwitcherProps = $props();

	const t = useMessages('walletCard', walletCardMessages, () => labels);
	const reduce = useReducedMotion();

	let rootEl = $state<HTMLDivElement | null>(null);
	let open = $state(false);
	// Hover only arms after the morph settles - otherwise the panel expands under
	// the cursor and flashes a phantom hover bg on whatever item it lands on.
	let armed = $state(false);

	useDismiss({
		open: () => open,
		onDismiss: () => (open = false),
		layerEl: () => rootEl
	});

	$effect(() => {
		if (!open) {
			armed = false;
			return;
		}
		const timer = setTimeout(
			() => (armed = true),
			reduce.current ? 0 : 280
		);
		return () => clearTimeout(timer);
	});

	// One shared surface: the panel clips open from the trigger's left edge
	// (React's layoutId morph), so the header row never reflows.
	const presence = usePresence(
		() => open,
		() => (reduce.current ? 0 : 480)
	);
	const morphProgress = new Spring(0, { ...MORPH });
	const chevronRot = new Spring(0, { ...MORPH });

	$effect(() => {
		if (reduce.current) {
			void morphProgress.set(open ? 1 : 0, { instant: true });
			void chevronRot.set(open ? 180 : 0, { instant: true });
		} else {
			morphProgress.target = open ? 1 : 0;
			chevronRot.target = open ? 180 : 0;
		}
	});

	const sizerAccount = $derived(activeAccount ?? accounts[0]);
	const clipInset = $derived((1 - clamp01(morphProgress.current)) * 100);
</script>

<!--
	static (not relative) so the absolute trigger + panel anchor to the
	header row and can span its full width, covering the icons.
-->
<div bind:this={rootEl} class={cn('min-w-0', className)}>
	<!-- in-flow sizer: reserves the widest possible trigger footprint (every
	     account name stacked in one grid cell) so the header row width never
	     changes - neither when the trigger leaves the flow nor when a shorter
	     account name is selected. -->
	<!-- svelte-ignore a11y_incorrect_aria_attribute_type_boolean -->
	<div aria-hidden class={cn(HEAD, 'pointer-events-none opacity-0')}>
		{#if sizerAccount}
			<AccountAvatar account={sizerAccount} />
		{/if}
		<span class="grid">
			{#each accounts as account (account.id)}
				<span
					class="col-start-1 row-start-1 text-sm font-medium whitespace-nowrap"
				>
					{account.name}
				</span>
			{/each}
		</span>
		<ChevronDown class="h-4 w-4" />
	</div>

	{#if !open}
		<button
			type="button"
			aria-haspopup="listbox"
			aria-expanded={false}
			onclick={() => (open = true)}
			style="border-radius: 20px;"
			class={cn(
				HEAD,
				// shifted left by the padding so the avatar sits flush with the
				// card content edge (aligned with the balance + buttons below).
				'absolute top-0 -left-2 z-20 max-w-full outline-none transition-colors hover:bg-muted/60'
			)}
		>
			{#if activeAccount}
				<AccountAvatar account={activeAccount} />
				<span class="truncate text-sm font-medium text-foreground">
					{activeAccount.name}
				</span>
				<span class="text-muted-foreground">
					<ChevronDown class="h-4 w-4" />
				</span>
			{/if}
		</button>
	{/if}

	{#if presence.present}
		<div
			role="listbox"
			inert={!open}
			style="border-radius: 24px; clip-path: inset(0 {clipInset}% 0 0 round 24px);"
			class="absolute top-0 -right-2 -left-2 z-30 overflow-hidden border border-border/30 bg-background backdrop-blur-md"
		>
			<button
				type="button"
				onclick={() => (open = false)}
				class={cn(HEAD, 'w-full outline-none')}
			>
				{#if activeAccount}
					<AccountAvatar account={activeAccount} />
				{/if}
				<span
					class="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
				>
					{activeAccount?.name ?? t('selectAccount')}
				</span>
				<span
					class="text-muted-foreground"
					style="transform: rotate({chevronRot.current}deg);"
				>
					<ChevronDown class="h-4 w-4" />
				</span>
			</button>

			<ul
				class={cn(
					'max-h-64 overflow-y-auto p-2',
					armed ? '' : 'pointer-events-none'
				)}
			>
				{#each accounts as account, index (account.id)}
					{@const selected = account.id === activeAccount?.id}
					<li
						in:itemIn={{
							delay: LIST_DELAY_MS + index * ITEM_STAGGER_MS,
							reduce: reduce.current
						}}
						class={cn(
							'flex items-center rounded-full pr-2 text-sm transition-colors',
							selected
								? 'bg-muted text-foreground'
								: cn(
										'text-muted-foreground',
										armed && 'hover:bg-muted hover:text-foreground'
									)
						)}
					>
						<button
							type="button"
							role="option"
							aria-selected={selected}
							onclick={() => {
								onSelect(account.id);
								open = false;
							}}
							class="flex min-w-0 flex-1 items-center gap-2.5 rounded-full px-2 py-2 text-left outline-none"
						>
							<AccountAvatar {account} />
							<span class="flex min-w-0 flex-1 flex-col">
								<span class="truncate font-medium">
									{account.name}
								</span>
								<span
									class="truncate text-xs text-muted-foreground"
								>
									{truncateAddress(account.address)}
								</span>
							</span>
							{#if selected}
								<Check class="h-4 w-4 shrink-0 text-foreground" />
							{/if}
						</button>
						<WalletCopyButton value={account.address} {labels} />
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
