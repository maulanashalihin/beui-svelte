<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';
	import type { CitationItem } from './citations.svelte';

	export interface CitationListProps {
		/** Sources listed in order, numbered from 1. */
		citations: CitationItem[];
		/** Prefix for row ids that `Citation` markers link to. Generated when omitted. */
		idPrefix?: string;
		/** The citation a marker just led to; its row is lit. */
		highlightedId?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function rowInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				`opacity: ${t}; transform: translateY(${params.reduce ? 0 : (1 - t) * 6}px);`
		};
	}
</script>

<script lang="ts">
	import { ExternalLink } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import CitationFavicon from './citation-favicon.svelte';
	import { citationTargetId } from './citation.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		citations,
		idPrefix,
		highlightedId,
		class: className
	}: CitationListProps = $props();

	const reduce = useReducedMotion();
	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));
	const resolvedPrefix = $derived(idPrefix ?? `citation-list-${baseId}`);
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet rowContent(citation: CitationItem, index: number)}
	<CitationFavicon url={citation.url} icon={citation.icon} />
	<span class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
		<span
			class="truncate text-sm font-medium text-foreground/80 transition-colors group-hover/citation:text-foreground"
		>
			{@render nodeOrText(citation.title)}
		</span>
		{#if citation.domain}
			<span class="min-w-0 truncate text-xs text-muted-foreground/60">
				{@render nodeOrText(citation.domain)}
			</span>
		{/if}
	</span>
	<span class="flex shrink-0 items-center gap-1.5">
		<span
			class="grid size-5 place-items-center rounded-full bg-foreground/[0.05] text-[11px] font-medium tabular-nums text-muted-foreground"
		>
			{index}
		</span>
		{#if citation.url}
			<ExternalLink
				class="size-3.5 text-muted-foreground/40 transition-colors group-hover/citation:text-muted-foreground"
			/>
		{/if}
	</span>
{/snippet}

<div class={cn('grid gap-0.5', className)}>
	{#each citations as citation, index (citation.id)}
		{@const highlighted = citation.id === highlightedId}
		{@const rowClass = cn(
			'group/citation flex items-center gap-2 rounded-lg px-1.5 py-1 outline-none transition-colors duration-200 outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring target:bg-foreground/[0.07] scroll-my-3',
			highlighted && 'bg-foreground/[0.07] hover:bg-foreground/[0.07]'
		)}
		<div
			in:rowInOut={{ reduce: reduce.current }}
			out:rowInOut={{ reduce: reduce.current }}
		>
			{#if citation.url}
				<a
					id={citationTargetId(resolvedPrefix, citation.id)}
					href={citation.url}
					target="_blank"
					rel="noreferrer noopener"
					class={rowClass}
				>
					{@render rowContent(citation, index + 1)}
				</a>
			{:else}
				<div id={citationTargetId(resolvedPrefix, citation.id)} class={rowClass}>
					{@render rowContent(citation, index + 1)}
				</div>
			{/if}
		</div>
	{/each}
</div>
