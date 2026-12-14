<script lang="ts" module>
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { swapMessages, type SwapMessages } from './messages';
	import type { Chain, Token, TokenSide } from './types';

	export interface TokenPickerProps {
		/** Whether the sheet is open. */
		open: boolean;
		/** Which side is being picked for. Names the dialog. */
		side: TokenSide | null;
		/** Networks the tokens are grouped and filtered by. */
		chains: Chain[];
		/** Tokens offered in the list. */
		tokens: Token[];
		/** Id of the token currently on the picked side, highlighted in the list. */
		selectedId: string;
		/** Called with the picked token id. The parent closes the sheet. */
		onPick: (id: string) => void;
		/** Called when the sheet asks to close (backdrop, Escape, close button). */
		onClose: () => void;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Search, X } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_PANEL } from '../../../ease';
	import { useFocusTrap } from '../../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useOnOpen } from '../../../hooks/use-on-open.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import ChainChip from './chain-chip.svelte';
	import TokenDot from './token-dot.svelte';
	import { formatAmount } from './utils';

	let {
		open,
		side,
		chains,
		tokens,
		selectedId,
		onPick,
		onClose,
		labels,
		class: className
	}: TokenPickerProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
	const reduce = useReducedMotion();

	let chainFilter = $state('all');
	let q = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	let sheetEl = $state<HTMLDivElement | null>(null);

	useOnOpen(
		() => open,
		() => {
			q = '';
		}
	);

	$effect(() => {
		if (!open) return;
		const frame = requestAnimationFrame(() =>
			inputEl?.focus({ preventScroll: true })
		);
		return () => cancelAnimationFrame(frame);
	});

	// A modal sheet: Tab stays inside, Escape closes, focus returns to the
	// token button that opened it.
	useFocusTrap(
		() => open,
		() => sheetEl,
		{ onEscape: () => onClose() }
	);

	const presence = usePresence(
		() => open,
		() => (reduce.current ? 180 : 380)
	);

	const popular = $derived(tokens.filter((token) => token.popular).slice(0, 6));
	const chainById = $derived(new Map(chains.map((chain) => [chain.id, chain])));

	const filtered = $derived.by(() => {
		const needle = q.trim().toLowerCase();
		return tokens.filter((token) => {
			if (chainFilter !== 'all' && token.chainId !== chainFilter) return false;
			if (!needle) return true;
			const chain = chainById.get(token.chainId);
			return [token.symbol, token.name, chain?.name, token.address].some((h) =>
				h?.toLowerCase().includes(needle)
			);
		});
	});

	const panelSpring = new Spring(0, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});
	const backdropTween = new Tween(0, { duration: 200, easing: easeOut });

	$effect(() => {
		if (open) {
			panelSpring.target = 1;
			void backdropTween.set(1, { duration: 200, easing: easeOut });
		} else {
			panelSpring.target = 0;
			void backdropTween.set(0, { duration: 200, easing: easeOut });
		}
	});

	const panelOpacity = $derived(Math.min(1, Math.max(0, panelSpring.current)));
	const panelY = $derived(reduce.current ? 0 : (1 - panelSpring.current) * 100);
</script>

{#if presence.present}
	<button
		type="button"
		aria-label={t('close')}
		onclick={onClose}
		inert={!open}
		style="opacity: {backdropTween.current};"
		class="absolute inset-0 z-10 cursor-default bg-background/40 backdrop-blur-sm"
	>
	</button>

	<div
		bind:this={sheetEl}
		tabindex={-1}
		inert={!open}
		role="dialog"
		aria-modal="true"
		aria-label={t(side === 'from' ? 'selectFromToken' : 'selectToToken')}
		style="opacity: {reduce.current ? panelOpacity : 1}; transform: translateY({panelY}%);"
		class={cn(
			'absolute inset-x-0 bottom-0 z-20 flex max-h-[92%] flex-col rounded-t-2xl border-t border-border bg-card shadow-2xl outline-none',
			className
		)}
	>
		<div class="flex justify-center pt-2.5 pb-1">
			<span class="h-1 w-9 rounded-full bg-muted"></span>
		</div>

		<div class="flex items-center gap-2 border-b border-border px-4 pb-3">
			<Search class="h-4 w-4 shrink-0 text-muted-foreground" />
			<input
				bind:this={inputEl}
				value={q}
				oninput={(event) => (q = event.currentTarget.value)}
				placeholder={t('searchPlaceholder')}
				class="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
			/>
			<button
				type="button"
				onclick={onClose}
				aria-label={t('close')}
				class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted/60 hover:text-foreground"
			>
				<X class="h-3.5 w-3.5" />
			</button>
		</div>

		<div
			class="flex items-center gap-1.5 overflow-x-auto border-b border-border px-3 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
		>
			<ChainChip
				active={chainFilter === 'all'}
				onClick={() => (chainFilter = 'all')}
				label={t('allChains')}
			/>
			{#each chains as c (c.id)}
				<ChainChip
					active={chainFilter === c.id}
					onClick={() => (chainFilter = c.id)}
					chain={c}
				/>
			{/each}
		</div>

		<div class="flex-1 overflow-y-auto px-3 pt-3 pb-4">
			{#if !q && chainFilter === 'all'}
				<p
					class="px-1 pb-2 text-[11px] font-medium tracking-wider text-muted-foreground uppercase"
				>
					{t('popular')}
				</p>
				<div
					class="flex items-center gap-1.5 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
				>
					{#each popular as token (token.id)}
						{@const chain = chainById.get(token.chainId)}
						{#if chain}
							<button
								type="button"
								onclick={() => onPick(token.id)}
								class="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-background/50 py-1 pr-3 pl-1 text-sm font-medium text-foreground transition-transform hover:border-border active:scale-[0.97]"
							>
								<TokenDot {token} {chain} size={22} />
								{token.symbol}
							</button>
						{/if}
					{/each}
				</div>
			{/if}

			<p
				class="px-1 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase"
			>
				{q
					? t('results')
					: chainFilter === 'all'
						? t('trending')
						: t('tokens')}
			</p>
			<ul class="flex flex-col gap-0.5">
				{#if filtered.length === 0}
					<li class="py-8 text-center text-xs text-muted-foreground">
						{t('empty')}
					</li>
				{/if}
				{#each filtered as token (token.id)}
					{@const chain = chainById.get(token.chainId)}
					{#if chain}
						{@const active = token.id === selectedId}
						<li>
							<button
								type="button"
								onclick={() => onPick(token.id)}
								class={cn(
									'flex w-full items-center justify-between rounded-full px-3 py-2 text-left transition-colors active:scale-[0.97]',
									active ? 'bg-muted/60' : 'hover:bg-muted/60'
								)}
							>
								<span class="flex min-w-0 items-center gap-2.5">
									<TokenDot {token} {chain} size={32} />
									<span class="flex min-w-0 flex-col">
										<span
											class="truncate text-sm font-medium text-foreground"
										>
											{token.name}
										</span>
										<span
											class="truncate text-[11px] text-muted-foreground"
										>
											{token.symbol} · {chain.name}
										</span>
									</span>
								</span>
								<span
									class="shrink-0 text-right text-[11px] text-muted-foreground tabular-nums"
								>
									{token.address ??
										(token.balance ? formatAmount(token.balance) : '')}
								</span>
							</button>
						</li>
					{/if}
				{/each}
			</ul>
		</div>
	</div>
{/if}
