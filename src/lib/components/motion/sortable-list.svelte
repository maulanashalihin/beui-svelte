<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { SortableListMessages } from './sortable-list/messages';

	export { sortableListMessages } from './sortable-list/messages';
	export type { SortableListMessages };
	export { useSortableList } from './sortable-list/context.svelte';

	export interface SortableListProps<T extends { id: string }> {
		/** The items in their current order, for controlled use (`bind:items`). */
		items?: T[];
		/** The initial items when uncontrolled. Default: [] */
		defaultItems?: T[];
		/** Called with the reordered items after a drag, key move or undo. */
		onItemsChange?: (items: T[]) => void;
		/** Convenience row contents when children are omitted. */
		renderItem?: Snippet<[T, number]>;
		/** Returns an item's name for handle labels and move announcements. */
		getItemLabel: (item: T) => string;
		/** Compose parts; the snippet receives items in their current order. */
		children?: Snippet<[T[]]>;
		/** Accessible name for the list. Default: "Sortable items" */
		label?: string;
		/** Turn off dragging, key moves and undo. Default: false */
		disabled?: boolean;
		/** Show the automatic undo button in the convenience composition. Default: true */
		showUndo?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto every row. */
		itemClassName?: string;
		/** Override any built-in string. */
		labels?: Partial<SortableListMessages>;
	}
</script>

<script lang="ts" generics="T extends { id: string }">
	import { setContext, untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import {
		SORTABLE_LIST_KEY,
		type MoveDirection,
		type SortableListContextValue
	} from './sortable-list/context.svelte';
	import { sortableListMessages as sortableListDefaults } from './sortable-list/messages';
	import SortableListGroup from './sortable-list/group.svelte';
	import SortableListItem from './sortable-list/item.svelte';
	import SortableListHandle from './sortable-list/handle.svelte';
	import SortableListItemContent from './sortable-list/item-content.svelte';
	import SortableListUndo from './sortable-list/undo.svelte';

	let {
		items: controlledItems = $bindable(),
		defaultItems = [],
		onItemsChange,
		renderItem,
		getItemLabel,
		children,
		label: labelProp,
		disabled = false,
		showUndo = true,
		class: className,
		itemClassName,
		labels
	}: SortableListProps<T> = $props();

	untrack(() => {
		if (children === undefined && !renderItem)
			throw new Error('SortableList requires children or renderItem.');
	});

	const t = useMessages('sortableList', sortableListDefaults, () => labels);
	const label = $derived(labelProp ?? t('label'));
	let internalItems = $state<T[]>(untrack(() => defaultItems));
	const items = $derived(controlledItems === undefined ? internalItems : controlledItems);
	const ids = $derived(items.map((item) => item.id));
	const instructionsId = untrack(() => `beui-sortable-list-${Math.random().toString(36).slice(2, 10)}`);

	$effect(() => {
		if (new Set(ids).size !== ids.length)
			throw new Error('SortableList requires unique item ids.');
	});

	let previous = $state<string[] | null>(null);
	let announcement = $state('');
	let dragStartIds: string[] | null = null;
	let rootEl = $state<HTMLDivElement | null>(null);
	let pendingFocusId: string | null = null;

	// Stable item ids keep focus and content attached to their row during sorting.
	$effect(() => {
		void items;
		if (pendingFocusId === null) return;
		const targetId = pendingFocusId;
		pendingFocusId = null;
		const target = Array.from(
			rootEl?.querySelectorAll<HTMLButtonElement>('button[data-sortable-id]') ?? []
		).find((button) => button.dataset.sortableId === targetId);
		target?.focus({ preventScroll: true });
	});

	function liveItems(): T[] {
		return untrack(() => items);
	}

	function change(next: T[]) {
		if (controlledItems === undefined) internalItems = next;
		else controlledItems = next;
		onItemsChange?.(next);
	}

	function reorder(nextIds: string[]) {
		if (disabled) return;
		const current = liveItems();
		const byId = new Map(current.map((item) => [item.id, item]));
		const next = nextIds.flatMap((id) => {
			const item = byId.get(id);
			return item ? [item] : [];
		});
		// Consumers can remove rows during a drag. Only publish a full permutation.
		if (next.length === current.length && new Set(nextIds).size === next.length)
			change(next);
	}

	function move(id: string, direction: MoveDirection) {
		const current = liveItems();
		const from = current.findIndex((item) => item.id === id);
		const to =
			direction === 'first'
				? 0
				: direction === 'last'
					? current.length - 1
					: from + direction;
		if (disabled || from < 0 || to < 0 || to >= current.length || from === to) return;
		const next = [...current];
		const [item] = next.splice(from, 1);
		next.splice(to, 0, item);
		previous = current.map((entry) => entry.id);
		change(next);
		announcement = t('moved', {
			item: getItemLabel(item),
			position: to + 1,
			total: current.length
		});
	}

	const canUndo = $derived(
		previous !== null &&
			previous.length === ids.length &&
			previous.every((id) => ids.includes(id)) &&
			previous.some((id, index) => id !== ids[index])
	);

	function undo() {
		if (disabled || !previous || !canUndo) return;
		pendingFocusId = previous.find((id, index) => id !== ids[index]) ?? previous[0];
		reorder(previous);
		previous = null;
		announcement = t('restored');
	}

	function beginDrag() {
		dragStartIds = liveItems().map((item) => item.id);
	}

	function finishDrag(id: string) {
		const before = dragStartIds;
		dragStartIds = null;
		const current = liveItems();
		const index = current.findIndex((item) => item.id === id);
		const item = current[index];
		if (item && before?.some((oldId, at) => oldId !== current[at]?.id)) {
			previous = before;
			announcement = t('moved', {
				item: getItemLabel(item),
				position: index + 1,
				total: current.length
			});
		}
	}

	const itemEls = new Map<string, HTMLElement>();
	const ctx = $state<SortableListContextValue>(
		untrack(() => ({
			ids: items.map((item) => item.id),
			labels: new Map(items.map((item) => [item.id, getItemLabel(item)])),
			label: labelProp ?? t('label'),
			disabled,
			instructions: instructionsId,
			itemClassName,
			t: (key, values) => t(key, values),
			canUndo: false,
			reorder,
			move,
			undo,
			beginDrag,
			finishDrag,
			registerItem: (id: string, element: HTMLElement) => {
				itemEls.set(id, element);
			},
			unregisterItem: (id: string, element: HTMLElement) => {
				if (itemEls.get(id) === element) itemEls.delete(id);
			},
			itemEl: (id: string) => itemEls.get(id)
		}))
	);
	$effect(() => {
		ctx.ids = ids;
		ctx.labels = new Map(items.map((item) => [item.id, getItemLabel(item)]));
		ctx.label = label;
		ctx.disabled = disabled;
		ctx.itemClassName = itemClassName;
		ctx.canUndo = canUndo;
	});
	setContext(SORTABLE_LIST_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('w-full max-w-md', className)}>
	<p id={instructionsId} class="sr-only">
		{t('instructions')}
	</p>
	{#if children === undefined}
		<SortableListGroup aria-label={label}>
			{#each items as item, index (item.id)}
				<SortableListItem id={item.id}>
					<SortableListHandle />
					<SortableListItemContent>
						{@render renderItem?.(item, index)}
					</SortableListItemContent>
				</SortableListItem>
			{/each}
		</SortableListGroup>
		{#if showUndo}
			<SortableListUndo />
		{/if}
	{:else}
		{@render children?.(items)}
	{/if}
	<span role="status" aria-live="polite" class="sr-only">
		{announcement}
	</span>
</div>
