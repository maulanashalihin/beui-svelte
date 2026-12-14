<script lang="ts" module>
	import type { TableTranslate } from './messages.svelte';
	import type { HeaderCellMap, SortState, TableColumn } from './types.svelte';

	export interface HeaderCellProps<T> {
		/** The column this cell heads. */
		column: TableColumn<T>;
		/** Index of the column in display order. */
		index: number;
		/** Number of columns, for the drop-end indicator on the last cell. */
		columnCount: number;
		/** Fixed header row height in px. */
		rowHeight: number;
		/** Whether the user prefers reduced motion. */
		reduce: boolean;
		/** Header element map shared with the resize/reorder hooks. */
		thCells: HeaderCellMap;
		/** The active sort, or null for none. */
		sort: SortState | null;
		/** Cycle this column's sort (asc, desc, none). */
		onToggleSort: (key: string) => void;
		/** Allow dragging the right edge to resize. */
		resizable: boolean;
		/** Begin a resize drag on this column. */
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
		/** Begin a reorder drag on this column. */
		onReorderStart: (key: string, e: PointerEvent) => void;
		/** Continue the reorder drag. */
		onReorderMove: (e: PointerEvent) => void;
		/** End the reorder drag. */
		onReorderEnd: (e: PointerEvent) => void;
		/** When set, non-sortable headers become editable column-name inputs. */
		onColumnRename?: (columnKey: string, value: string) => void;
		/** Whether this column's menu handle is showing. */
		isActive: boolean;
		/** The pointer entered this cell: activate its column handle. */
		onColumnActivate?: (key: string) => void;
		/** The pointer left: deactivate after the grace delay. */
		onColumnDeactivate?: () => void;
		/** The resolved translator from the table root. */
		t: TableTranslate;
	}

	/** Registers the th into the shared element map (the resize/reorder hooks read rects from it). */
	function cellRef(
		node: HTMLElement,
		params: { cells: HeaderCellMap; key: string }
	): { update: (next: { cells: HeaderCellMap; key: string }) => void; destroy: () => void } {
		params.cells[params.key] = node;
		return {
			update(next) {
				if (next.key !== params.key) delete params.cells[params.key];
				params = next;
				params.cells[params.key] = node;
			},
			destroy() {
				if (params.cells[params.key] === node) params.cells[params.key] = null;
			}
		};
	}
</script>

<script lang="ts" generics="T">
	import { ChevronUp, GripVertical } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { TOUCH_GESTURE_CLASS } from '../../../touch';
	import { cn } from '../../../utils';
	import { alignFlex, alignText, COLUMN_ACTIVE_SHADOW } from './utils.svelte';

	let {
		column,
		index,
		columnCount,
		rowHeight,
		reduce,
		thCells,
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
		onColumnRename,
		isActive,
		onColumnActivate,
		onColumnDeactivate,
		t
	}: HeaderCellProps<T> = $props();

	const active = $derived(sort?.key === column.key);
	const isDragging = $derived(dragKey === column.key);
	const isDrop = $derived(dragKey !== null && dropIndex === index);
	const isDropEnd = $derived(dragKey !== null && dropIndex === columnCount && index === columnCount - 1);
	const headerText = $derived(typeof column.header === 'string' ? column.header : '');

	// SPRING_PRESS drag lift: scale + fade while this column is being reordered.
	const pressSpring = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const scaleSpring = new Spring(1, pressSpring);
	const opacitySpring = new Spring(1, pressSpring);
	$effect(() => {
		scaleSpring.target = isDragging && !reduce ? 1.04 : 1;
		opacitySpring.target = isDragging ? 0.5 : 1;
	});

	// Chevron: flips 180 on desc, dims while inactive. Tween honours EASE_OUT.
	const chevronRotate = new Tween(untrack(() => (active && sort?.direction === 'desc' ? 180 : 0)), {
		duration: 0,
		easing: easeOut
	});
	const chevronOpacity = new Tween(untrack(() => (active ? 1 : 0.35)), {
		duration: 0,
		easing: easeOut
	});
	$effect(() => {
		const duration = reduce ? 0 : 180;
		chevronRotate.set(active && sort?.direction === 'desc' ? 180 : 0, { duration, easing: easeOut });
		chevronOpacity.set(active ? 1 : 0.35, { duration, easing: easeOut });
	});
</script>

<th
	use:cellRef={{ cells: thCells, key: column.key }}
	onpointerenter={() => onColumnActivate?.(column.key)}
	onpointerleave={() => onColumnDeactivate?.()}
	style={isActive ? `box-shadow: ${COLUMN_ACTIVE_SHADOW};` : undefined}
	aria-sort={active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : undefined}
	data-drop={isDrop ? 'true' : undefined}
	data-dropend={isDropEnd ? 'true' : undefined}
	class={cn(
		'group sticky top-0 z-10 border-b border-border bg-muted p-0 font-medium text-muted-foreground',
		'data-[drop=true]:before:absolute data-[drop=true]:before:inset-y-0 data-[drop=true]:before:left-0 data-[drop=true]:before:w-0.5 data-[drop=true]:before:bg-primary',
		'data-[dropend=true]:after:absolute data-[dropend=true]:after:inset-y-0 data-[dropend=true]:after:right-0 data-[dropend=true]:after:w-0.5 data-[dropend=true]:after:bg-primary'
	)}
>
	<div
		class={cn('flex h-full items-center', alignFlex(column.align))}
		style="height: {rowHeight}px; transform: scale({scaleSpring.current}); opacity: {opacitySpring.current};"
	>
		{#if reorderable}
			<button
				type="button"
				aria-label={t('reorderColumn', { column: column.key })}
				onpointerdown={(e) => onReorderStart(column.key, e)}
				onpointermove={(e) => onReorderMove(e)}
				onpointerup={(e) => onReorderEnd(e)}
				onpointercancel={(e) => onReorderEnd(e)}
				class={cn(
					'flex h-full w-6 cursor-grab touch-none items-center justify-center text-muted-foreground/60 transition-colors hover:text-foreground active:cursor-grabbing',
					// The grip owns the whole press, so iOS must not open its
					// callout out of the same one and cancel the drag.
					TOUCH_GESTURE_CLASS
				)}
			>
				<GripVertical class="h-3.5 w-3.5" />
			</button>
		{/if}
		{#if column.sortable}
			<button
				type="button"
				onclick={() => onToggleSort(column.key)}
				class={cn(
					'flex h-full min-w-0 flex-1 items-center gap-1 px-4 select-none transition-colors hover:text-foreground',
					alignFlex(column.align),
					active && 'text-foreground'
				)}
			>
				<span class="truncate">
					{#if typeof column.header === 'string'}{column.header}{:else}{@render column.header()}{/if}
				</span>
				<span
					aria-hidden="true"
					class="inline-flex shrink-0"
					style="transform: rotate({chevronRotate.current}deg); opacity: {chevronOpacity.current};"
				>
					<ChevronUp class="h-3.5 w-3.5" />
				</span>
			</button>
		{:else if onColumnRename}
			<input
				value={headerText}
				aria-label={t('renameColumn', { column: column.key })}
				size={1}
				oninput={(e) => onColumnRename(column.key, e.currentTarget.value)}
				class={cn(
					'min-w-0 flex-1 truncate appearance-none rounded-md border-0 bg-transparent px-4 font-medium text-muted-foreground outline-none transition-colors focus:bg-muted focus:text-foreground',
					alignText(column.align)
				)}
			/>
		{:else}
			<span class={cn('min-w-0 flex-1 truncate px-4', alignText(column.align))}>
				{#if typeof column.header === 'string'}{column.header}{:else}{@render column.header()}{/if}
			</span>
		{/if}
	</div>
	{#if resizable}
		<button
			type="button"
			aria-label={t('resizeColumn', { column: column.key })}
			tabindex={-1}
			onpointerdown={(e) => onResizeStart(column.key, e)}
			onpointermove={(e) => onResizeMove(e)}
			onpointerup={(e) => onResizeEnd(e)}
			onpointercancel={(e) => onResizeEnd(e)}
			class={cn(
				'absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none bg-transparent transition-colors hover:bg-muted',
				// Same for the resize drag: the handle drives it end to end.
				TOUCH_GESTURE_CLASS
			)}
		></button>
	{/if}
</th>
