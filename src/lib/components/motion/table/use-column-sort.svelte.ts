import { untrack } from 'svelte';
import type { SortState, TableColumn, TableRow } from './types.svelte';
import { readSortValue } from './utils.svelte';

export interface UseColumnSortOptions<T> {
	/** Rows to sort (getter). */
	rows: () => TableRow<T>[];
	/** Column definitions (getter). */
	columns: () => TableColumn<T>[];
	/** The active sort, or undefined when uncontrolled (getter). */
	sort: () => SortState | null | undefined;
	/** The initial sort when uncontrolled. Default: null */
	defaultSort?: SortState | null;
	/** Called with the new sort when a header click cycles asc, desc, then none. */
	onSortChange?: (sort: SortState | null) => void;
	/** Writes a controlled sort back to the owner's bindable prop. */
	setSort?: (sort: SortState | null) => void;
}

/**
 * Sort state + the sorted row order. Port of beUI React's `useColumnSort()`:
 * getters replace React's props object so the derived order always reads the
 * latest rows/columns through the caller's reactive values.
 */
export function useColumnSort<T>({
	rows,
	columns,
	sort: getSort,
	defaultSort = null,
	onSortChange,
	setSort
}: UseColumnSortOptions<T>) {
	let internalSort = $state<SortState | null>(untrack(() => defaultSort));

	const sort = $derived(getSort() !== undefined ? (getSort() as SortState | null) : internalSort);

	function commit(next: SortState | null) {
		if (getSort() === undefined) internalSort = next;
		else setSort?.(next);
		onSortChange?.(next);
	}

	function toggleSort(key: string) {
		if (!sort || sort.key !== key) {
			commit({ key, direction: 'asc' });
		} else if (sort.direction === 'asc') {
			commit({ key, direction: 'desc' });
		} else {
			commit(null);
		}
	}

	const sortedRows = $derived.by(() => {
		const liveRows = rows();
		const liveSort = sort;
		if (!liveSort) return liveRows;
		const column = columns().find((c) => c.key === liveSort.key);
		if (!column) return liveRows;
		const copy = [...liveRows];
		copy.sort((a, b) => {
			const av = readSortValue(a.row, column);
			const bv = readSortValue(b.row, column);
			let cmp: number;
			if (typeof av === 'number' && typeof bv === 'number') {
				cmp = av - bv;
			} else {
				cmp = String(av).localeCompare(String(bv));
			}
			return liveSort.direction === 'asc' ? cmp : -cmp;
		});
		return copy;
	});

	return {
		get sort() {
			return sort;
		},
		get sortedRows() {
			return sortedRows;
		},
		toggleSort
	};
}
