<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { CitationsMessages } from './citation.svelte';

	export type { CitationsMessages };

	/** A node or plain text, as React's `ReactNode` was. Rendered via `nodeOrText`. */
	export type CitationNode = string | Snippet;

	export interface CitationItem {
		/** Unique key for the source, matched by a `Citation` marker's `citationId`. */
		id: string;
		/** Source name shown as the row's main text. */
		title: CitationNode;
		/** Muted text after the title, such as the site's host. */
		domain?: CitationNode;
		/** Link opened in a new tab and the favicon source. Omit for a plain row. */
		url?: string;
		/**
		 * Replaces the URL favicon, e.g. a document icon for non-web sources. An svg
		 * child is sized to match the favicon; falsy values fall back to the favicon.
		 */
		icon?: CitationNode;
	}

	export interface CitationsProps {
		/** Sources listed in order, numbered from 1. */
		citations: CitationItem[];
		/** Text of the toggle button. Default: "Sources" */
		title?: CitationNode;
		/** Whether the list is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the list starts expanded when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the list expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Prefix for row ids that `Citation` markers link to. Generated when omitted. */
		idPrefix?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<CitationsMessages>;
	}
</script>

<script lang="ts">
	import { BookOpenText, ChevronDown } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import AgentDisclosure from './agent-disclosure.svelte';
	import CitationList from './citation-list.svelte';
	import { citationsMessages as citationsDefaults, citationTargetId } from './citation.svelte';
	import { SPRING_SWAP } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		citations,
		title,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		idPrefix,
		class: className,
		labels
	}: CitationsProps = $props();

	const t = useMessages('citations', citationsDefaults, () => labels);
	const reduce = useReducedMotion();

	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));
	const contentId = `${baseId}-content`;
	const resolvedPrefix = $derived(idPrefix ?? `citation-${baseId}`);

	let internalOpen = $state(untrack(() => defaultOpen));
	const currentOpen = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const rotate = new Spring(untrack(() => (openProp ?? defaultOpen ? 180 : 0)), {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		rotate.target = currentOpen ? 180 : 0;
		if (reduce.current) void rotate.set(currentOpen ? 180 : 0, { instant: true });
	});

	// A marker links to its source row. While the list is folded that row is
	// hidden, so the jump would land on nothing: open the list, then bring the
	// row into view once it is shown.
	let highlightedId = $state<string | undefined>(undefined);

	$effect(() => {
		const prefix = resolvedPrefix;
		// Returns true when the hash names one of this list's sources.
		const reveal = (hash: string) => {
			const citation = citations.find(
				(item) => citationTargetId(prefix, item.id) === hash
			);
			if (!citation) return false;
			if (!currentOpen) setOpen(true);
			highlightedId = citation.id;
			// After the list has opened, bring the row just into view: no jump to
			// the top of the page, where a sticky header would cover it.
			window.setTimeout(() => {
				document.getElementById(hash)?.scrollIntoView({
					block: 'nearest',
					behavior: reduce.current ? 'auto' : 'smooth'
				});
			}, 0);
			return true;
		};
		const decode = (value: string) => {
			try {
				return decodeURIComponent(value);
			} catch {
				return value;
			}
		};
		const onHash = () => reveal(decode(window.location.hash.slice(1)));
		// Marker clicks are handled here rather than as a plain jump, which
		// lands on nothing while the list is folded and pins the row under the
		// page header when it is open.
		const onClick = (event: MouseEvent) => {
			const link = (event.target as Element | null)?.closest?.("a[href^='#']");
			if (!link) return;
			if (reveal(decode(link.getAttribute('href')?.slice(1) ?? ''))) {
				event.preventDefault();
			}
		};
		window.addEventListener('hashchange', onHash);
		document.addEventListener('click', onClick);
		return () => {
			window.removeEventListener('hashchange', onHash);
			document.removeEventListener('click', onClick);
		};
	});
</script>

{#snippet nodeOrText(node: CitationNode | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

<div class={cn('w-full text-sm', className)}>
	<button
		type="button"
		aria-expanded={currentOpen}
		aria-controls={contentId}
		onclick={() => setOpen(!currentOpen)}
		class="group -ml-1 flex min-h-8 items-center gap-2 rounded-full px-1 text-left text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
	>
		<BookOpenText class="size-4" />
		<span class="font-medium"
			>{#if title !== undefined}{@render nodeOrText(title)}{:else}{t('title')}{/if}</span
		>
		<span
			class="rounded-full bg-foreground/[0.06] px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
		>
			{citations.length}
		</span>
		<span
			aria-hidden="true"
			class="text-muted-foreground/60"
			style="transform: rotate({rotate.current}deg);"
		>
			<ChevronDown class="size-3.5" />
		</span>
	</button>

	<AgentDisclosure id={contentId} open={currentOpen}>
		<CitationList citations={citations} idPrefix={resolvedPrefix} {highlightedId} class="mt-1" />
	</AgentDisclosure>
</div>
