// Shared state for the sortable list family. Port of beUI React's
// `sortable-list.tsx` contexts: the root owns ordering, undo history, the live
// announcement and the item-element registry the drag reads; each item owns
// its drag session for the handle inside it.

import { getContext } from 'svelte';
import type { SortableListTranslate } from './messages';

export type MoveDirection = -1 | 1 | 'first' | 'last';

export interface SortableListContextValue {
	/** Item ids in their current order. */
	ids: string[];
	/** Accessible names by item id, for handle labels and announcements. */
	labels: Map<string, string>;
	/** Accessible name for the list. */
	label: string;
	/** Whether dragging, key moves and undo are turned off. */
	disabled: boolean;
	/** Id of the sr-only instructions paragraph. */
	instructions: string;
	/** Classes merged onto every row. */
	itemClassName?: string;
	/** Resolves a message key in the provider's locale. */
	t: SortableListTranslate;
	/** Whether an undo would change the order. */
	canUndo: boolean;
	/** Publishes a full permutation of the current ids. */
	reorder: (ids: string[]) => void;
	/** Moves one item by a step, or to an edge. */
	move: (id: string, direction: MoveDirection) => void;
	/** Restores the order from before the last move or drag. */
	undo: () => void;
	/** Snapshots the order at the start of a drag. */
	beginDrag: () => void;
	/** Announces the landing spot if a drag changed the order. */
	finishDrag: (id: string) => void;
	/** Registers a row element for drag geometry. */
	registerItem: (id: string, element: HTMLElement) => void;
	/** Drops a row element registration. */
	unregisterItem: (id: string, element: HTMLElement) => void;
	/** The registered row element for an id, when mounted. */
	itemEl: (id: string) => HTMLElement | undefined;
}

export const SORTABLE_LIST_KEY = 'beui-sortable-list';

export function useSortableListContext(part: string): SortableListContextValue {
	const ctx = getContext<SortableListContextValue>(SORTABLE_LIST_KEY);
	if (!ctx) throw new Error(`${part} must be used within <SortableList>.`);
	return ctx;
}

/** Shared ordering and undo actions for custom list controls. */
export function useSortableList() {
	const ctx = useSortableListContext('useSortableList');
	return {
		get ids() {
			return ctx.ids;
		},
		get disabled() {
			return ctx.disabled;
		},
		get canUndo() {
			return ctx.canUndo;
		},
		moveItem: ctx.move,
		undo: ctx.undo
	};
}

export interface SortableListItemContextValue {
	/** Identity of the item this row shows. */
	id: string;
	/** Accessible name of the item. */
	label: string;
	/** Whether the row is being dragged. */
	dragging: boolean;
	/** Starts a drag from a handle pointerdown. */
	startDrag: (event: PointerEvent, handleEl: HTMLElement) => void;
	/** Feeds a drag pointermove. */
	moveDrag: (event: PointerEvent) => void;
	/** Ends a drag on pointerup, pointercancel or lost capture. */
	endDrag: (event: PointerEvent, cancelled: boolean) => void;
}

export const SORTABLE_LIST_ITEM_KEY = 'beui-sortable-list-item';

export function useSortableListItemContext(part: string): SortableListItemContextValue {
	const ctx = getContext<SortableListItemContextValue>(SORTABLE_LIST_ITEM_KEY);
	if (!ctx) throw new Error(`${part} must be used within <SortableListItem>.`);
	return ctx;
}
