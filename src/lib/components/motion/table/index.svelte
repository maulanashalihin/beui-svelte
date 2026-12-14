<script lang="ts" module>
	export { tableMessages, type TableMessages, type TableTranslate } from './messages.svelte';
	export type { SortDirection, SortState, TableColumn, TableProps } from './types.svelte';

	/**
	 * Narrowest a column of bare inputs may be floored to and still show a value:
	 * the cell's own `px-4` eats 32 of it.
	 */
	const INPUT_COLUMN_WIDTH = 120;

	/** The root font size Tailwind's rem scale assumes, and the pre-measure guess. */
	const DEFAULT_ROOT_FONT_SIZE = 16;

	/** Registers a body row element by row id (the row handle reads its rect). */
	function rowRef(
		node: HTMLElement,
		params: { rows: Record<string, HTMLElement | null>; id: string }
	): { update: (next: { rows: Record<string, HTMLElement | null>; id: string }) => void; destroy: () => void } {
		params.rows[params.id] = node;
		return {
			update(next) {
				if (next.id !== params.id) delete params.rows[params.id];
				params = next;
				params.rows[params.id] = node;
			},
			destroy() {
				if (params.rows[params.id] === node) params.rows[params.id] = null;
			}
		};
	}
</script>

<script lang="ts" generics="T">
	import { onDestroy, untrack } from 'svelte';
	import Checkbox from '../checkbox.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import EditableCell from './editable-cell.svelte';
	import { tableMessages as tableDefaults } from './messages.svelte';
	import RowHandle from './row-handle.svelte';
	import SkeletonRows from './skeleton-rows.svelte';
	import TableHeader from './table-header.svelte';
	import type {
		SortState as SortStateType,
		TableProps as TablePropsType,
		TableRow as TableRowType
	} from './types.svelte';
	import { useColumnReorder } from './use-column-reorder.svelte';
	import { useColumnResize } from './use-column-resize.svelte';
	import { useColumnSort } from './use-column-sort.svelte';
	import { useRowSelection } from './use-row-selection.svelte';
	import { alignText, CHECKBOX_PX, CHECKBOX_WIDTH, readCell, resolveColumnWidth } from './utils.svelte';

	let {
		data,
		columns,
		getRowId,
		selectable = false,
		selectedRowIds: selectedRowIdsProp = $bindable<string[] | undefined>(undefined),
		defaultSelectedRowIds,
		onSelectionChange,
		sort: sortProp = $bindable<SortStateType | null | undefined>(undefined),
		defaultSort = null,
		onSortChange,
		resizable = false,
		minColumnWidth = 64,
		onColumnResize,
		reorderable = false,
		onColumnOrderChange,
		onCellEdit,
		onColumnRename,
		onInsertRow,
		onDeleteRow,
		onInsertColumn,
		onDeleteColumn,
		rowHeight = 48,
		height = 440,
		overscan = 10,
		onEndReached,
		loading = false,
		skeletonRows = 3,
		emptyState,
		labels,
		class: className
	}: TablePropsType<T> = $props();

	const t = useMessages('table', tableDefaults, () => labels);
	const reduceHook = useReducedMotion();

	const thCells: Record<string, HTMLElement | null> = {};
	const rowCells: Record<string, HTMLElement | null> = {};

	let scrollTop = $state(0);
	let viewportHeight = $state(0);
	let rootFontSize = $state(DEFAULT_ROOT_FONT_SIZE);

	// Measured once after mount: a document that sets its own html font-size
	// lays a rem column out against that size (React's useRootFontSize).
	$effect(() => {
		const measured = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
		if (measured > 0) rootFontSize = measured;
	});

	const rows = $derived<TableRowType<T>[]>(
		data.map((row, index) => ({
			row,
			id: getRowId ? getRowId(row, index) : String(index)
		}))
	);

	const reorder = useColumnReorder(untrack(() => ({
		columns: () => columns,
		thCells,
		onColumnOrderChange
	})));

	const sortHook = useColumnSort<T>(untrack(() => ({
		rows: () => rows,
		columns: () => columns,
		sort: () => sortProp,
		defaultSort: untrack(() => defaultSort),
		onSortChange,
		setSort: (next) => {
			sortProp = next;
		}
	})));

	const resize = useColumnResize<T>(untrack(() => ({
		orderedColumns: () => reorder.orderedColumns,
		thCells,
		minColumnWidth: () => minColumnWidth,
		onColumnResize
	})));

	const selection = useRowSelection<T>(untrack(() => ({
		sortedRows: () => sortHook.sortedRows,
		selectedRowIds: () => selectedRowIdsProp,
		defaultSelectedRowIds: untrack(() => defaultSelectedRowIds),
		onSelectionChange,
		setSelectedRowIds: (ids) => {
			selectedRowIdsProp = ids;
		}
	})));

	const orderedColumns = $derived(reorder.orderedColumns);
	const widths = $derived(resize.widths);
	const sort = $derived(sortHook.sort);
	const sortedRows = $derived(sortHook.sortedRows);

	// Fixed-height virtualization by hand (no @tanstack/virtual on the Svelte
	// side): the scroll offset + viewport height pick the rendered window.
	const totalCount = $derived(sortedRows.length);
	const startIndex = $derived.by(() => {
		if (totalCount === 0) return 0;
		const first = Math.floor(scrollTop / rowHeight) - overscan;
		return Math.min(Math.max(first, 0), totalCount);
	});
	const visibleCount = $derived.by(() => {
		if (viewportHeight <= 0) return overscan * 2 + 1;
		return Math.ceil(viewportHeight / rowHeight) + overscan * 2;
	});
	const endIndex = $derived(Math.min(totalCount, startIndex + visibleCount));
	const visibleRows = $derived(
		sortedRows.slice(startIndex, endIndex).map((entry, i) => ({ entry, index: startIndex + i }))
	);
	const paddingTop = $derived(startIndex * rowHeight);
	const paddingBottom = $derived(Math.max(totalCount - endIndex, 0) * rowHeight);

	const hasRowMenu = $derived(Boolean(onInsertRow || onDeleteRow));
	const hasColumnMenu = $derived(Boolean(onInsertColumn || onDeleteColumn));
	// Only shrink-wrap (w-max) once every column has an explicit resized width;
	// otherwise stay fill-width so a flexible column can't size to cell content.
	const sized = $derived(
		orderedColumns.length > 0 && orderedColumns.every((c) => widths[c.key] != null)
	);

	// In a container narrower than the columns, `table-layout: fixed` shrinks
	// every column toward zero instead of scrolling. Floor the table at what the
	// columns actually asked for - an absolute declared width where there is one,
	// and for the ones sharing the remainder whatever content they can fall back
	// on - then let the viewport scroll past it.
	const minTableWidth = $derived.by(() => {
		// A column whose cells render bare inputs has no content for the fallback
		// to measure, which is exactly the column that collapses; a renamable
		// header is an input too, and in a fixed layout the header row is what
		// sizes the column.
		const total = orderedColumns.reduce((sum, column) => {
			const resized = widths[column.key];
			if (resized != null) return sum + resized;
			const declared = resolveColumnWidth(column.width, rootFontSize);
			if (declared != null) return sum + declared;
			const inputOnly = Boolean(onColumnRename) || (!column.cell && Boolean(column.editable));
			return sum + (inputOnly ? Math.max(minColumnWidth, INPUT_COLUMN_WIDTH) : minColumnWidth);
		}, selectable ? CHECKBOX_PX : 0);
		return Math.round(total);
	});

	// Infinite scroll: fire onEndReached once per near-bottom dwell, paused while
	// loading; the guard resets when the load completes.
	let endReached = false;
	$effect(() => {
		if (!loading) endReached = false;
	});

	function handleScroll(event: Event) {
		const el = event.currentTarget as HTMLDivElement;
		scrollTop = el.scrollTop;
		if (!onEndReached || loading || endReached) return;
		if (el.scrollHeight - el.scrollTop - el.clientHeight < rowHeight * 4) {
			endReached = true;
			onEndReached();
		}
	}

	// Small delay on leave so the pointer can cross the gap from the header cell
	// to the portal handle without the column deactivating.
	let activeColumn = $state<string | null>(null);
	let deactivateTimer: ReturnType<typeof setTimeout> | null = null;
	function activateColumn(key: string) {
		if (deactivateTimer) clearTimeout(deactivateTimer);
		deactivateTimer = null;
		activeColumn = key;
	}
	function deactivateColumn() {
		if (deactivateTimer) clearTimeout(deactivateTimer);
		deactivateTimer = setTimeout(() => (activeColumn = null), 100);
	}

	let activeRow = $state<{ id: string; index: number; top: number; left: number } | null>(null);
	let rowTimer: ReturnType<typeof setTimeout> | null = null;
	function activateRow(id: string, index: number) {
		if (rowTimer) clearTimeout(rowTimer);
		rowTimer = null;
		const el = rowCells[id];
		if (!el) return;
		const rect = el.getBoundingClientRect();
		activeRow = { id, index, top: rect.top + rect.height / 2, left: rect.left };
	}
	function deactivateRow() {
		if (rowTimer) clearTimeout(rowTimer);
		rowTimer = setTimeout(() => (activeRow = null), 100);
	}
	onDestroy(() => {
		if (deactivateTimer) clearTimeout(deactivateTimer);
		if (rowTimer) clearTimeout(rowTimer);
	});

	// Real columns + checkbox; the trailing spacer adds one more in colSpans.
	const leadColumns = $derived(columns.length + (selectable ? 1 : 0));
</script>

<div class={cn('w-full overflow-hidden border border-border bg-background text-sm', className)}>
	<div
		bind:clientHeight={viewportHeight}
		onscroll={handleScroll}
		class="overflow-auto"
		style="height: {height}px"
	>
		<table
			class={cn('border-collapse', sized ? 'w-max' : undefined)}
			style="table-layout: fixed; min-width: max(100%, {minTableWidth}px);"
		>
			<colgroup>
				{#if selectable}<col style="width: {CHECKBOX_WIDTH}" />{/if}
				{#each orderedColumns as column (column.key)}
					{@const override = widths[column.key]}
					{@const width = override ? `${override}px` : column.width}
					<col style={width ? `width: ${width};` : undefined} />
				{/each}
				<!-- Empty filler owns the leftover space - no gap, content unpinned. -->
				<col />
			</colgroup>

			<TableHeader
				columns={orderedColumns}
				{rowHeight}
				reduce={reduceHook.current}
				{thCells}
				{selectable}
				allSelected={selection.allSelected}
				someSelected={selection.someSelected}
				onToggleAll={() => selection.toggleAll()}
				{sort}
				onToggleSort={(key) => sortHook.toggleSort(key)}
				{resizable}
				onResizeStart={(key, e) => resize.startResize(key, e)}
				onResizeMove={(e) => resize.moveResize(e)}
				onResizeEnd={(e) => resize.endResize(e)}
				{reorderable}
				dragKey={reorder.dragKey}
				dropIndex={reorder.dropIndex}
				onReorderStart={(key, e) => reorder.startReorder(key, e)}
				onReorderMove={(e) => reorder.moveReorder(e)}
				onReorderEnd={(e) => reorder.endReorder(e)}
				{onInsertColumn}
				{onDeleteColumn}
				{onColumnRename}
				activeColumn={hasColumnMenu ? activeColumn : null}
				onColumnActivate={hasColumnMenu ? activateColumn : undefined}
				onColumnDeactivate={hasColumnMenu ? deactivateColumn : undefined}
				t={t}
			/>

			<tbody>
				{#if sortedRows.length === 0}
					{#if loading}
						<SkeletonRows
							count={Math.max(1, Math.ceil(height / rowHeight))}
							columns={orderedColumns}
							{selectable}
							{rowHeight}
						/>
					{:else}
						<tr>
							<td colspan={leadColumns + 1} class="p-10 text-center text-muted-foreground">
								{#if emptyState}{@render emptyState()}{:else}{t('empty')}{/if}
							</td>
						</tr>
					{/if}
				{:else}
					{#if paddingTop > 0}
						<tr aria-hidden="true" style="height: {paddingTop}px">
							<td colspan={leadColumns + 1}></td>
						</tr>
					{/if}
					{#each visibleRows as { entry, index } (entry.id)}
						{@const isSelected = selection.selected.has(entry.id)}
						<tr
							use:rowRef={{ rows: rowCells, id: entry.id }}
							data-selected={isSelected}
							style="height: {rowHeight}px"
							onpointerenter={hasRowMenu ? () => activateRow(entry.id, index) : undefined}
							onpointerleave={hasRowMenu ? deactivateRow : undefined}
							class={cn(
								'border-b border-border/60 transition-colors',
								'data-[selected=true]:bg-muted/60',
								'hover:bg-muted/50'
							)}
						>
							{#if selectable}
								<td class="text-center">
									<div class="flex items-center justify-center">
										<Checkbox
											checked={isSelected}
											onCheckedChange={() => selection.toggleRow(entry.id)}
											aria-label={t('selectRow', { row: index + 1 })}
										/>
									</div>
								</td>
							{/if}
							{#each orderedColumns as column (column.key)}
								<td class={cn('truncate px-4 text-foreground', alignText(column.align))}>
									{#if column.cell}
										{@render column.cell(entry.row)}
									{:else if column.editable}
										<EditableCell
											value={String(readCell(entry.row, column) ?? '')}
											label={t('cellLabel', { column: column.key, row: index + 1 })}
											placeholder={t('cellPlaceholder')}
											onChange={(next) => onCellEdit?.(entry.id, column.key, next)}
										/>
									{:else}
										{@const value = readCell(entry.row, column)}
										{#if typeof value === 'string' || typeof value === 'number'}{value}{/if}
									{/if}
								</td>
							{/each}
							<td aria-hidden="true"></td>
						</tr>
					{/each}
					{#if paddingBottom > 0}
						<tr aria-hidden="true" style="height: {paddingBottom}px">
							<td colspan={leadColumns + 1}></td>
						</tr>
					{/if}
					{#if loading}
						<SkeletonRows count={skeletonRows} columns={orderedColumns} {selectable} {rowHeight} />
					{/if}
				{/if}
			</tbody>
		</table>
	</div>
	{#if hasRowMenu && activeRow}
		<RowHandle
			top={activeRow.top}
			left={activeRow.left}
			id={activeRow.id}
			index={activeRow.index}
			{onInsertRow}
			{onDeleteRow}
			onEnter={() => activeRow && activateRow(activeRow.id, activeRow.index)}
			onLeave={deactivateRow}
			t={t}
		/>
	{/if}
</div>
