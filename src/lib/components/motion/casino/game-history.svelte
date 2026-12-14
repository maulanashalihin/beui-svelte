<script lang="ts" module>
	import { HEAT_PILL, type GameHistoryEntry } from './game-parts.svelte';

	export type { GameHistoryEntry };
	export type GameHistoryTier = keyof typeof HEAT_PILL;

	export interface GameHistoryProps {
		/** Recent rounds, newest first. */
		history: GameHistoryEntry[];
		/** Drop the slide-in to a plain fade. */
		reduce: boolean;
		/** Pill colour per value. Default `heat`; return "jackpot" to mark a top tier. */
		tier?: (value: number) => GameHistoryTier;
		/** Accessible name for the strip. */
		'aria-label': string;
		/** Shown before the first round, e.g. "Recent rounds show here". */
		emptyLabel: string;
		/** Classes merged onto the root list. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { formatMultiplier, heat as heatTier } from './game-parts.svelte';
	import { cn } from '../../../utils';

	let {
		history,
		reduce,
		tier = untrack(() => heatTier),
		'aria-label': ariaLabel,
		emptyLabel,
		class: className
	}: GameHistoryProps = $props();
</script>

<ul
	aria-label={ariaLabel}
	class={cn(
		'flex items-center gap-1.5 overflow-hidden [mask-image:linear-gradient(to_right,black_85%,transparent)]',
		className
	)}
>
	{#if history.length === 0}
		<li class="text-xs text-muted-foreground">{emptyLabel}</li>
	{:else}
		{#each history as entry (entry.id)}
			<li
				class={cn(
					'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
					HEAT_PILL[(tier ?? heatTier)(entry.value)],
					reduce ? 'beui-history-fade' : 'beui-history-in'
				)}
			>
				{formatMultiplier(entry.value)}
			</li>
		{/each}
	{/if}
</ul>

<style>
	.beui-history-in {
		animation: beui-history-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-history-fade {
		animation: beui-history-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-history-in {
		from {
			opacity: 0;
			transform: translateX(-8px) scale(0.9);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-history-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
</style>
