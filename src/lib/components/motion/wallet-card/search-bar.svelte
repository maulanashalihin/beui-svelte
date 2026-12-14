<script lang="ts" module>
	import { easeOut } from '../../../easing';
	import { ITEM_STAGGER_MS, LIST_DELAY_MS } from './constants';
	import { walletCardMessages, type WalletCardMessages } from './messages';

	export interface SearchBarProps {
		/** Placeholder for the search input. Defaults to the `searchPlaceholder` label. */
		placeholder?: string;
		/** Recent searches shown in the expanded search panel. Default: [] */
		recent?: string[];
		/** Called with the search text as the user types or picks a recent search. */
		onChange?: (value: string) => void;
		/** Called with the trimmed query on Enter, or with a picked recent search. */
		onSubmit?: (value: string) => void;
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
	import { History, Search } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { MORPH } from './constants';

	let {
		placeholder,
		recent = [],
		onChange,
		onSubmit,
		labels,
		class: className
	}: SearchBarProps = $props();

	const t = useMessages('walletCard', walletCardMessages, () => labels);
	const reduce = useReducedMotion();

	let rootEl = $state<HTMLDivElement | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let open = $state(false);
	let value = $state('');
	// Hover arms after the dropdown reveals so it doesn't flash a phantom hover.
	let armed = $state(false);

	const close = () => (open = false);

	useDismiss({
		open: () => open,
		onDismiss: () => close(),
		layerEl: () => rootEl
	});

	$effect(() => {
		if (open) inputEl?.focus();
	});

	$effect(() => {
		if (!open) {
			armed = false;
			return;
		}
		const id = setTimeout(() => (armed = true), reduce.current ? 0 : 260);
		return () => clearTimeout(id);
	});

	// One connected panel: input + results clip open from the trigger's right
	// edge (React's layoutId morph growing leftward), so filtering as you type
	// resizes only the list and never re-fires the morph.
	const presence = usePresence(
		() => open,
		() => (reduce.current ? 0 : 480)
	);
	const morphProgress = new Spring(0, { ...MORPH });

	$effect(() => {
		if (reduce.current) {
			void morphProgress.set(open ? 1 : 0, { instant: true });
		} else {
			morphProgress.target = open ? 1 : 0;
		}
	});

	const query = $derived(value.trim().toLowerCase());
	const filtered = $derived(
		query ? recent.filter((r) => r.toLowerCase().includes(query)) : recent
	);
	const clipInset = $derived((1 - clamp01(morphProgress.current)) * 100);
	// The leading icon + input fade in a beat after the surface starts opening.
	const inputOpacity = $derived(
		reduce.current
			? 1
			: Math.min(1, Math.max(0, (morphProgress.current - 0.24) / 0.3))
	);

	function submit(next: string) {
		onSubmit?.(next);
		open = false;
	}
</script>

<!--
	static so the open bar + dropdown anchor to the header row (spanning its
	width), while the slot below reserves the icon's footprint.
-->
<div bind:this={rootEl} class={cn('shrink-0', className)}>
	<!-- reserve the icon's width while open (the icon has left the flow) -->
	{#if open}
		<!-- svelte-ignore a11y_incorrect_aria_attribute_type_boolean -->
		<div aria-hidden class="h-8 w-8"></div>
	{/if}

	{#if !open}
		<button
			type="button"
			aria-label={t('search')}
			onclick={() => (open = true)}
			style="border-radius: 16px;"
			class="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground"
		>
			<Search class="h-4 w-4" />
		</button>
	{/if}

	{#if presence.present}
		<div
			inert={!open}
			style="border-radius: 24px; clip-path: inset(0 0 0 {clipInset}% round 24px);"
			class="absolute top-0 -right-2 -left-2 z-40 overflow-hidden border border-border/30 bg-background backdrop-blur-md"
		>
			<div class="flex h-10 items-center gap-2.5 px-4">
				<span class="shrink-0" style="opacity: {inputOpacity};">
					<Search class="h-4 w-4 text-muted-foreground" />
				</span>
				<input
					bind:this={inputEl}
					style="opacity: {inputOpacity};"
					value={value}
					oninput={(event) => {
						value = event.currentTarget.value;
						onChange?.(value);
					}}
					onkeydown={(event) => {
						if (event.key === 'Enter' && value.trim()) submit(value.trim());
						if (event.key === 'Escape') close();
					}}
					placeholder={placeholder ?? t('searchPlaceholder')}
					class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
				/>
			</div>

			<div class="h-px bg-border/40"></div>

			{#if filtered.length > 0}
				<ul
					class={cn(
						'max-h-56 overflow-y-auto p-2',
						armed ? '' : 'pointer-events-none'
					)}
				>
					{#each filtered as term, index (term)}
						<li
							in:itemIn={{
								delay: LIST_DELAY_MS + index * ITEM_STAGGER_MS,
								reduce: reduce.current
							}}
						>
							<button
								type="button"
								onclick={() => {
									value = term;
									onChange?.(term);
									submit(term);
								}}
								class={cn(
									'flex h-8 w-full items-center gap-2.5 rounded-full px-2 text-left text-sm text-muted-foreground outline-none transition-colors',
									armed && 'hover:bg-muted hover:text-foreground'
								)}
							>
								<History class="h-4 w-4 shrink-0" />
								<span class="min-w-0 flex-1 truncate">{term}</span>
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="flex flex-col items-center gap-1 px-4 py-8 text-center">
					<Search class="h-5 w-5 text-muted-foreground/60" />
					<p class="text-sm text-muted-foreground">
						{t(query ? 'noMatches' : 'noRecent')}
					</p>
				</div>
			{/if}
		</div>
	{/if}
</div>
