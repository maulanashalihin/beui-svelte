<script lang="ts" module>
	import type { TableTranslate } from './messages.svelte';
	import type { HeaderCellMap, InsertPosition, SortState, TableColumn } from './types.svelte';

	export interface TableHeaderProps<T> {
		/** Columns in display order. */
		columns: TableColumn<T>[];
		/** Fixed header row height in px. */
		rowHeight: number;
		/** Whether the user prefers reduced motion. */
		reduce: boolean;
		/** Header element map shared with the resize/reorder hooks. */
		thCells: HeaderCellMap;
		/** Render the leading select-all checkbox cell. */
		selectable: boolean;
		/** Whether every row is selected. */
		allSelected: boolean;
		/** Whether some (but maybe not all) rows are selected. */
		someSelected: boolean;
		/** Toggle all rows. */
		onToggleAll: () => void;
		/** The active sort, or null for none. */
		sort: SortState | null;
		/** Cycle a column's sort. */
		onToggleSort: (key: string) => void;
		/** Allow dragging the right edge to resize. */
		resizable: boolean;
		/** Begin a resize drag. */
		onResizeStart: (key: string, e: PointerEvent) => void;
		/** Continue the resize drag. */
		onResizeMove: (e: PointerEvent) => void;
		/** End the resize drag. */
		onResizeEnd: (e: PointerEvent) => void;
		/** Allow dragging the grip to reorder. */
		reorderable: boolean;
		/** Key of the column being drag-reordered, or null. */
		dragKey: string | null;
		/** Index the dragged column would drop at, or null. */
		dropIndex: number | null;
		/** Begin a reorder drag. */
		onReorderStart: (key: string, e: PointerEvent) => void;
		/** Continue the reorder drag. */
		onReorderMove: (e: PointerEvent) => void;
		/** End the reorder drag. */
		onReorderEnd: (e: PointerEvent) => void;
		/** Insert a column before or after an index. */
		onInsertColumn?: (index: number, position: InsertPosition) => void;
		/** Delete a column by key and index. */
		onDeleteColumn?: (columnKey: string, index: number) => void;
		/** When set, non-sortable headers become editable column-name inputs. */
		onColumnRename?: (columnKey: string, value: string) => void;
		/** Key of the column whose menu handle is showing, or null. */
		activeColumn: string | null;
		/** The pointer entered a header cell. */
		onColumnActivate?: (key: string) => void;
		/** The pointer left the header (after the grace delay). */
		onColumnDeactivate?: () => void;
		/** The resolved translator from the table root. */
		t: TableTranslate;
	}
</script>

<script lang="ts" generics="T">
	import Checkbox from '../checkbox.svelte';
	import ColumnHandle from './column-handle.svelte';
	import HeaderCell from './header-cell.svelte';

	let {
		columns,
		rowHeight,
		reduce,
		thCells,
		selectable,
		allSelected,
		someSelected,
		onToggleAll,
		sort,
		onToggleSort,
		resizable,
		onResizeStart,
		onResizeMove,
		onResizeEnd,
		reorderable,
		dragKey,
		dropIndex,
		onReorderStart,
		onReorderMove,
		onReorderEnd,
		onInsertColumn,
		onDeleteColumn,
		onColumnRename,
		activeColumn,
		onColumnActivate,
		onColumnDeactivate,
		t
	}: TableHeaderProps<T> = $props();

	const hasColumnMenu = $derived(Boolean(onInsertColumn || onDeleteColumn));
	const activeIndex = $derived(columns.findIndex((c) => c.key === activeColumn));

	// The handle's fixed spot, captured when the active column changes (React
	// reads the rect at render; here the effect re-reads on activation).
	let handlePos = $state<{ top: number; left: number } | null>(null);
	$effect(() => {
		if (!hasColumnMenu || !activeColumn || activeIndex < 0) {
			handlePos = null;
			return;
		}
		const el = thCells[activeColumn];
		if (!el) {
			handlePos = null;
			return;
		}
		const rect = el.getBoundingClientRect();
		handlePos = { top: rect.top, left: rect.left + rect.width / 2 };
	});
</script>

{#if hasColumnMenu && activeColumn && activeIndex >= 0 && handlePos}
	<ColumnHandle
		top={handlePos.top}
		left={handlePos.left}
		columnKey={activeColumn}
		index={activeIndex}
		{onInsertColumn}
		{onDeleteColumn}
		onEnter={() => onColumnActivate?.(activeColumn as string)}
		onLeave={() => onColumnDeactivate?.()}
		{t}
	/>
{/if}

<thead>
	<tr style="height: {rowHeight}px">
		{#if selectable}
			<th class="sticky top-0 z-10 border-b border-border bg-muted">
				<div class="flex items-center justify-center">
					<Checkbox
						checked={allSelected}
						indeterminate={!allSelected && someSelected}
						onCheckedChange={() => onToggleAll()}
						aria-label={t('selectAll')}
						class="size-6 [&>button]:size-6"
					/>
				</div>
			</th>
		{/if}
		{#each columns as column, index (column.key)}
			<HeaderCell
				{column}
				{index}
				columnCount={columns.length}
				{rowHeight}
				{reduce}
				{thCells}
				{sort}
				{onToggleSort}
				{resizable}
				{onResizeStart}
				{onResizeMove}
				{onResizeEnd}
				{reorderable}
				{dragKey}
				{dropIndex}
				{onReorderStart}
				{onReorderMove}
				{onReorderEnd}
				{onColumnRename}
				isActive={activeColumn === column.key}
				{onColumnActivate}
				{onColumnDeactivate}
				{t}
			/>
		{/each}
		<th aria-hidden="true" class="sticky top-0 z-10 border-b border-border bg-muted"></th>
	</tr>
</thead>
