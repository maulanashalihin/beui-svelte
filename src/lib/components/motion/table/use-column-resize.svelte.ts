import { capturePointer, releasePointer } from '../../../touch';
import type { HeaderCellMap, TableColumn } from './types.svelte';

export interface UseColumnResizeOptions<T> {
	/** Columns in display order (getter). */
	orderedColumns: () => TableColumn<T>[];
	/** Header cell elements by column key, filled by the header's ref action. */
	thCells: HeaderCellMap;
	/** Minimum column width in px when resizing (getter). */
	minColumnWidth: () => number;
	/** Called with the column key and its new width in px when a resize drag ends. */
	onColumnResize?: (key: string, width: number) => void;
}

/**
 * Drag-to-resize column widths. Port of beUI React's `useColumnResize()`:
 * pointer handlers take the native `PointerEvent` and capture on the handle
 * via `lib/touch` (`capturePointer`/`releasePointer`).
 */
export function useColumnResize<T>({
	orderedColumns,
	thCells,
	minColumnWidth: getMinColumnWidth,
	onColumnResize
}: UseColumnResizeOptions<T>) {
	let resizeInfo: { key: string; startX: number; startWidth: number } | null = null;
	let widths = $state<Record<string, number>>({});

	function startResize(key: string, e: PointerEvent) {
		e.preventDefault();
		e.stopPropagation();
		// Freeze every column to its current pixel width so resizing one only
		// moves the trailing spacer, never the other columns.
		const snapshot = { ...widths };
		for (const column of orderedColumns()) {
			if (snapshot[column.key] == null) {
				const measured = thCells[column.key]?.getBoundingClientRect().width;
				snapshot[column.key] = measured ? Math.round(measured) : getMinColumnWidth();
			}
		}
		resizeInfo = {
			key,
			startX: e.clientX,
			startWidth: snapshot[key]
		};
		widths = snapshot;
		capturePointer(e.currentTarget as HTMLElement, e.pointerId);
	}

	function moveResize(e: PointerEvent) {
		const info = resizeInfo;
		if (!info) return;
		const width = Math.max(getMinColumnWidth(), info.startWidth + (e.clientX - info.startX));
		widths = { ...widths, [info.key]: width };
	}

	function endResize(e: PointerEvent) {
		const info = resizeInfo;
		resizeInfo = null;
		releasePointer(e.currentTarget as HTMLElement, e.pointerId);
		if (info) {
			onColumnResize?.(info.key, widths[info.key] ?? info.startWidth);
		}
	}

	return {
		get widths() {
			return widths;
		},
		startResize,
		moveResize,
		endResize
	};
}
