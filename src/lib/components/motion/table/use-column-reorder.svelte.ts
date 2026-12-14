import { untrack } from 'svelte';
import { capturePointer, releasePointer } from '../../../touch';
import type { HeaderCellMap, TableColumn } from './types.svelte';

export interface UseColumnReorderOptions<T> {
	/** Columns in their declared order (getter). */
	columns: () => TableColumn<T>[];
	/** Header cell elements by column key, filled by the header's ref action. */
	thCells: HeaderCellMap;
	/** Called with the column keys in their new order after a reorder drop. */
	onColumnOrderChange?: (keys: string[]) => void;
}

/**
 * Drag-to-reorder columns by their header grip. Port of beUI React's
 * `useColumnReorder()`: pointer handlers take the native `PointerEvent` and
 * capture on the grip via `lib/touch`.
 */
export function useColumnReorder<T>({
	columns,
	thCells,
	onColumnOrderChange
}: UseColumnReorderOptions<T>) {
	let order = $state<string[]>(untrack(() => columns().map((c) => c.key)));
	let dragKey = $state<string | null>(null);
	let dropIndex = $state<number | null>(null);

	// Apply the current order, tolerating columns added/removed at runtime. New
	// columns are placed at their position in `columns` (after their left
	// neighbor), not appended - so an inserted column lands where it was added.
	const orderedColumns = $derived.by(() => {
		const liveColumns = columns();
		const byKey = new Map(liveColumns.map((c) => [c.key, c]));
		const resultKeys = order.filter((k) => byKey.has(k));
		const present = new Set(resultKeys);
		liveColumns.forEach((column, i) => {
			if (present.has(column.key)) return;
			let at = resultKeys.length;
			if (i === 0) {
				at = 0;
			} else {
				const idx = resultKeys.indexOf(liveColumns[i - 1].key);
				at = idx === -1 ? i : idx + 1;
			}
			resultKeys.splice(at, 0, column.key);
			present.add(column.key);
		});
		return resultKeys
			.map((k) => byKey.get(k))
			.filter((c): c is TableColumn<T> => c !== undefined);
	});

	function dropIndexFor(clientX: number): number {
		const live = orderedColumns;
		for (let i = 0; i < live.length; i++) {
			const rect = thCells[live[i].key]?.getBoundingClientRect();
			if (rect && clientX < rect.left + rect.width / 2) return i;
		}
		return live.length;
	}

	function startReorder(key: string, e: PointerEvent) {
		e.preventDefault();
		e.stopPropagation();
		dragKey = key;
		capturePointer(e.currentTarget as HTMLElement, e.pointerId);
	}

	function moveReorder(e: PointerEvent) {
		if (!dragKey) return;
		dropIndex = dropIndexFor(e.clientX);
	}

	function endReorder(e: PointerEvent) {
		releasePointer(e.currentTarget as HTMLElement, e.pointerId);
		if (dragKey && dropIndex !== null) {
			const keys = orderedColumns.map((c) => c.key);
			const from = keys.indexOf(dragKey);
			if (from !== -1) {
				const without = keys.filter((_, i) => i !== from);
				let to = dropIndex;
				if (from < to) to--;
				without.splice(to, 0, dragKey);
				order = without;
				onColumnOrderChange?.(without);
			}
		}
		dragKey = null;
		dropIndex = null;
	}

	return {
		get orderedColumns() {
			return orderedColumns;
		},
		get dragKey() {
			return dragKey;
		},
		get dropIndex() {
			return dropIndex;
		},
		startReorder,
		moveReorder,
		endReorder
	};
}
