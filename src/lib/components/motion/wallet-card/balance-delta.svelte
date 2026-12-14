<script lang="ts" module>
	import { easeOut } from '../../../easing';

	export interface BalanceDeltaProps {
		/** Current balance; moves against the previous value become the pill. */
		balance: number;
		/** Change shown before the balance ever moves. */
		initialChange?: number;
		/** Text placed before the change amount. Default: "$" */
		prefix?: string;
	}

	function deltaTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 200,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 6}px) scale(${0.9 + 0.1 * t})`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { TrendingDown, TrendingUp } from 'lucide-svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		balance,
		initialChange,
		prefix = '$'
	}: BalanceDeltaProps = $props();

	const reduce = useReducedMotion();

	let prevBalance = untrack(() => balance);
	let delta = $state<{ id: number; amount: number } | null>(
		untrack(() => (initialChange ? { id: 0, amount: initialChange } : null))
	);

	// Persist the last change until the balance moves again - don't auto-hide.
	$effect(() => {
		const diff = balance - prevBalance;
		prevBalance = balance;
		if (diff === 0) return;
		delta = { id: Date.now(), amount: diff };
	});

	const up = $derived((delta?.amount ?? 0) > 0);
</script>

<div class="relative mt-2 flex h-7 items-center justify-center">
	{#if delta}
		{#key delta.id}
			<span
				transition:deltaTransition={{ reduce: reduce.current }}
				class={cn(
					'absolute top-1/2 left-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap tabular-nums',
					up
						? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
						: 'bg-red-500/15 text-red-600 dark:text-red-400'
				)}
			>
				{#if up}
					<TrendingUp class="h-3.5 w-3.5" />
				{:else}
					<TrendingDown class="h-3.5 w-3.5" />
				{/if}
				{up ? '+' : '-'}
				{prefix}
				{Math.abs(delta.amount).toLocaleString(undefined, {
					minimumFractionDigits: 2,
					maximumFractionDigits: 2
				})}
			</span>
		{/key}
	{/if}
</div>
