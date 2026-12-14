<script lang="ts" module>
	import type { Chain } from './types';

	export interface ChainChipProps {
		/** Whether this filter is the active one. */
		active: boolean;
		/** Called when the chip is pressed. */
		onClick: () => void;
		/** Chain to draw as a dot; omit for a text chip. */
		chain?: Chain;
		/** Text shown on a chain-less chip, and its tooltip when a chain is set. */
		label?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import ChainDot from './chain-dot.svelte';

	let {
		active,
		onClick,
		chain,
		label,
		class: className
	}: ChainChipProps = $props();
</script>

<button
	type="button"
	onclick={onClick}
	aria-pressed={active}
	class={cn(
		'inline-flex h-9 shrink-0 items-center justify-center rounded-full border transition-[color,background-color,border-color,transform] active:scale-[0.97]',
		chain ? 'w-9' : 'px-3',
		active
			? 'border-primary/20 bg-muted/60 text-foreground'
			: 'border-border/60 bg-background/40 text-foreground hover:border-border',
		className
	)}
	title={chain?.name ?? label}
>
	{#if chain}
		<ChainDot {chain} size={20} />
	{:else}
		<span class="text-xs font-medium">{label}</span>
	{/if}
</button>
