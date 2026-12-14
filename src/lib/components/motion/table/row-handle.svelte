<script lang="ts" module>
	import type { TableTranslate } from './messages.svelte';
	import type { InsertPosition } from './types.svelte';

	export interface RowHandleProps {
		/** Fixed viewport Y of the row's centre, captured when the row activated. */
		top: number;
		/** Fixed viewport X of the row's left edge, captured when the row activated. */
		left: number;
		/** Stable id of the row, handed to `onDeleteRow`. */
		id: string;
		/** Index of the row in the sorted order, handed to the callbacks. */
		index: number;
		/** Insert a row before or after this one. */
		onInsertRow?: (index: number, position: InsertPosition) => void;
		/** Delete this row. */
		onDeleteRow?: (rowId: string, index: number) => void;
		/** The pointer entered the handle: keep the row (and its handle) active. */
		onEnter: () => void;
		/** The pointer left: start deactivating. */
		onLeave: () => void;
		/** The resolved translator from the table root. */
		t: TableTranslate;
	}
</script>

<script lang="ts">
	import { ArrowDownToLine, ArrowUpToLine, MoreVertical, Trash2 } from 'lucide-svelte';
	import { portal } from '../../../portal';
	import TableMenu, { type TableMenuItem } from './table-menu.svelte';

	// The row handle, portaled so it can sit on the row's left border without the
	// scroll container clipping it. Straddles the border to bridge hover.
	let { top, left, id, index, onInsertRow, onDeleteRow, onEnter, onLeave, t }: RowHandleProps =
		$props();

	// Any scroll moves the row out from under the fixed handle: deactivate.
	$effect(() => {
		const onScroll = () => onLeave();
		window.addEventListener('scroll', onScroll, true);
		return () => window.removeEventListener('scroll', onScroll, true);
	});

	const items: TableMenuItem[] = $derived([
		...(onInsertRow
			? [
					{
						label: t('insertBefore'),
						icon: beforeIcon,
						onSelect: () => onInsertRow(index, 'before')
					},
					{
						label: t('insertAfter'),
						icon: afterIcon,
						onSelect: () => onInsertRow(index, 'after')
					}
				]
			: []),
		...(onDeleteRow
			? [
					{
						label: t('deleteRow'),
						icon: deleteIcon,
						destructive: true,
						onSelect: () => onDeleteRow(id, index)
					}
				]
			: [])
	]);
</script>

{#snippet beforeIcon()}
	<ArrowUpToLine />
{/snippet}

{#snippet afterIcon()}
	<ArrowDownToLine />
{/snippet}

{#snippet deleteIcon()}
	<Trash2 />
{/snippet}

{#snippet triggerIcon()}
	<MoreVertical class="h-3 w-3" />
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
		ariaLabel={t('rowOptions', { row: index + 1 })}
		triggerClass="flex h-6 w-2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
		trigger={triggerIcon}
		items={items}
	/>
</div>
