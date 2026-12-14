<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** One path segment for the data-driven list. The last item without `href` is the current page. */
	export interface BreadcrumbListItem {
		/** Stable key: entering and leaving paths animate by it. */
		id: string;
		label: string;
		href?: string;
	}

	export interface BreadcrumbListProps extends Omit<HTMLAttributes<HTMLOListElement>, 'class'> {
		/** Maximum visible slots, including the ellipsis. Minimum 3; Infinity disables collapsing. Default: 4 */
		maxItems?: number;
		/** Accessible label for the hidden ancestor disclosure. */
		overflowLabel?: string;
		/**
		 * Data-driven path segments. When supplied, the list owns the slicing
		 * React does over keyed children (first segment, ellipsis disclosure,
		 * last `maxItems - 2` segments) and renders each as a
		 * BreadcrumbItem/Link/Page with its separator inside. Svelte children
		 * snippets are opaque, so collapsing over passed children is not
		 * possible: with only `children`, every child renders.
		 */
		items?: BreadcrumbListItem[];
		/** Classes merged onto the list element. */
		class?: string;
		/** The ol element itself, for `bind:element` consumers. */
		element?: HTMLOListElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { onMount, setContext } from 'svelte';
	import { cn } from '../../utils';
	import {
		BREADCRUMB_LIST_PRESENCE_KEY,
		type BreadcrumbListPresence
	} from './breadcrumb.svelte';
	import BreadcrumbEllipsis from './breadcrumb-ellipsis.svelte';
	import BreadcrumbItem from './breadcrumb-item.svelte';
	import BreadcrumbLink from './breadcrumb-link.svelte';
	import BreadcrumbPage from './breadcrumb-page.svelte';
	import BreadcrumbSeparator from './breadcrumb-separator.svelte';

	let {
		class: className,
		maxItems = 4,
		overflowLabel,
		items,
		element = $bindable(),
		children,
		...rest
	}: BreadcrumbListProps = $props();

	// AnimatePresence initial={false}: the first render does not animate.
	const presence: BreadcrumbListPresence = $state({ entered: false });
	setContext(BREADCRUMB_LIST_PRESENCE_KEY, presence);
	onMount(() => {
		presence.entered = true;
	});

	const limit = $derived(
		Number.isFinite(maxItems) ? Math.max(3, Math.floor(maxItems)) : 4
	);
	const collapse = $derived(
		items !== undefined && maxItems !== Infinity && items.length > limit
	);
	const tailCount = $derived(limit - 2);
	const dataItems = $derived(items ?? []);
	const hiddenItems = $derived(
		collapse ? dataItems.slice(1, dataItems.length - tailCount) : []
	);
	const visibleItems = $derived(
		collapse ? [...dataItems.slice(0, 1), ...dataItems.slice(-tailCount)] : dataItems
	);

	function hrefFor(item: BreadcrumbListItem) {
		return item.href ?? `#${item.label.toLowerCase()}`;
	}
</script>

{#snippet pathItem(item: BreadcrumbListItem, isLast: boolean, originalIndex: number)}
	<BreadcrumbItem>
		{#if originalIndex > 0}
			<BreadcrumbSeparator />
		{/if}
		{#if isLast && !item.href}
			<BreadcrumbPage>{item.label}</BreadcrumbPage>
		{:else}
			<BreadcrumbLink href={hrefFor(item)}>{item.label}</BreadcrumbLink>
		{/if}
	</BreadcrumbItem>
{/snippet}

<ol
	bind:this={element}
	{...rest}
	class={cn('relative flex flex-wrap items-center gap-x-1 gap-y-1 text-sm', className)}
>
	{#if items}
		{#each visibleItems as item (item.id)}
			{@const originalIndex = dataItems.findIndex((entry) => entry.id === item.id)}
			{@render pathItem(item, originalIndex === dataItems.length - 1, originalIndex)}
			{#if collapse && originalIndex === 0}
				<BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbEllipsis label={overflowLabel}>
						{#each hiddenItems as hidden (hidden.id)}
							{@const hiddenIndex = dataItems.findIndex((entry) => entry.id === hidden.id)}
							{@render pathItem(hidden, false, hiddenIndex)}
						{/each}
					</BreadcrumbEllipsis>
				</BreadcrumbItem>
			{/if}
		{/each}
	{:else}
		{@render children?.()}
	{/if}
</ol>
