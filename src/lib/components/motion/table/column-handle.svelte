<script lang="ts" module>
	import type { TableTranslate } from './messages.svelte';
	import type { InsertPosition } from './types.svelte';

	export interface ColumnHandleProps {
		/** Fixed viewport Y of the header's top edge, captured when the column activated. */
		top: number;
		/** Fixed viewport X of the header's centre, captured when the column activated. */
		left: number;
		/** Key of the column, handed to `onDeleteColumn`. */
		columnKey: string;
		/** Index of the column in display order, handed to the callbacks. */
		index: number;
		/** Insert a column before or after this one. */
		onInsertColumn?: (index: number, position: InsertPosition) => void;
		/** Delete this column. */
		onDeleteColumn?: (columnKey: string, index: number) => void;
		/** The pointer entered the handle: keep the column active. */
		onEnter: () => void;
		/** The pointer left: start deactivating. */
		onLeave: () => void;
		/** The resolved translator from the table root. */
		t: TableTranslate;
	}
</script>

<script lang="ts">
	import { ArrowLeftToLine, ArrowRightToLine, MoreHorizontal, Trash2 } from 'lucide-svelte';
	import { portal } from '../../../portal';
	import TableMenu, { type TableMenuItem } from './table-menu.svelte';

	// The ellipse handle, portaled so it can sit on the column's top border without
	// the scroll container clipping it. Straddles the border to bridge hover.
	let {
		top,
		left,
		columnKey,
		index,
		onInsertColumn,
		onDeleteColumn,
		onEnter,
		onLeave,
		t
	}: ColumnHandleProps = $props();

	// Any scroll moves the header out from under the fixed handle: deactivate.
	$effect(() => {
		const onScroll = () => onLeave();
		window.addEventListener('scroll', onScroll, true);
		return () => window.removeEventListener('scroll', onScroll, true);
	});

	const items: TableMenuItem[] = $derived([
		...(onInsertColumn
			? [
					{
						label: t('insertBefore'),
						icon: beforeIcon,
						onSelect: () => onInsertColumn(index, 'before')
					},
					{
						label: t('insertAfter'),
						icon: afterIcon,
						onSelect: () => onInsertColumn(index, 'after')
					}
				]
			: []),
		...(onDeleteColumn
			? [
					{
						label: t('deleteColumn'),
						icon: deleteIcon,
						destructive: true,
						onSelect: () => onDeleteColumn(columnKey, index)
					}
				]
			: [])
	]);
</script>

{#snippet beforeIcon()}
	<ArrowLeftToLine />
{/snippet}

{#snippet afterIcon()}
	<ArrowRightToLine />
{/snippet}

{#snippet deleteIcon()}
	<Trash2 />
{/snippet}

{#snippet triggerIcon()}
	<MoreHorizontal class="h-3 w-3" />
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	use:portal
	style="position: fixed; top: {top}px; left: {left}px; transform: translate(-50%, -50%); z-index: 40;"
	onpointerenter={() => onEnter()}
	onpointerleave={() => onLeave()}
>
	<TableMenu
		ariaLabel={t('columnOptions', { column: columnKey })}
		triggerClass="flex h-2 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
		trigger={triggerIcon}
		items={items}
	/>
</div>
