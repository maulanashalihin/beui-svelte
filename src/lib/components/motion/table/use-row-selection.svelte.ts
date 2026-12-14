import { untrack } from 'svelte';
import type { TableRow } from './types.svelte';

export interface UseRowSelectionOptions<T> {
	/** Rows the selection toggles over (getter). */
	sortedRows: () => TableRow<T>[];
	/** Ids of the selected rows, or undefined when uncontrolled (getter). */
	selectedRowIds: () => string[] | undefined;
	/** Ids of the rows selected at first when uncontrolled. */
	defaultSelectedRowIds?: string[];
	/** Called with the selected row ids when the selection changes. */
	onSelectionChange?: (ids: string[]) => void;
	/** Writes a controlled selection back to the owner's bindable prop. */
	setSelectedRowIds?: (ids: string[]) => void;
}

/**
 * Row checkbox selection. Port of beUI React's `useRowSelection()`: a getter
 * for the controlled ids, a setter writing the owner's bindable prop, and the
 * change callback fired on every commit (React's `onSelectionChange`).
 */
export function useRowSelection<T>({
	sortedRows,
	selectedRowIds: getSelectedIds,
	defaultSelectedRowIds,
	onSelectionChange,
	setSelectedRowIds
}: UseRowSelectionOptions<T>) {
	let internalSelected = $state<Set<string>>(untrack(() => new Set(defaultSelectedRowIds)));

	const selected = $derived.by(() => {
		const controlled = getSelectedIds();
		return controlled !== undefined ? new Set(controlled) : internalSelected;
	});

	function commit(next: Set<string>) {
		if (getSelectedIds() === undefined) internalSelected = next;
		else setSelectedRowIds?.([...next]);
		onSelectionChange?.([...next]);
	}

	const allSelected = $derived(
		sortedRows().length > 0 && sortedRows().every((r) => selected.has(r.id))
	);
	const someSelected = $derived(sortedRows().some((r) => selected.has(r.id)));

	function toggleAll() {
		const next = new Set(selected);
		if (allSelected) {
			for (const r of sortedRows()) next.delete(r.id);
		} else {
			for (const r of sortedRows()) next.add(r.id);
		}
		commit(next);
	}

	function toggleRow(id: string) {
		const next = new Set(selected);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		commit(next);
	}

	return {
		get selected() {
			return selected;
		},
		get allSelected() {
			return allSelected;
		},
		get someSelected() {
			return someSelected;
		},
		toggleAll,
		toggleRow
	};
}
