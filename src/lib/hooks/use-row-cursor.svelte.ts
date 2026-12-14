/**
 * Where the keyboard or the pointer last moved to: the row's id, stamped with
 * the query it was placed under.
 */
type RowCursor = { id: string; query: string };

/** The cursor's row, or -1 once the query has moved on or the row has left. */
function indexOfCursor(
	rows: readonly { id: string }[],
	query: string,
	cursor: RowCursor | null
) {
	if (cursor === null || cursor.query !== query) return -1;
	return rows.findIndex((row) => row.id === cursor.id);
}

/**
 * The highlighted row of a list whose rows can change under it. Port of beUI
 * React's `useRowCursor()`.
 *
 * The cursor holds the row's id, not its position: a position alone cannot
 * tell a list that shrank from one that swapped its rows for a different set
 * of the same length. A cursor whose row has left returns the highlight to
 * the first row. `rows`/`query` are getters so the callbacks stay stable and
 * always read the latest list.
 */
export function useRowCursor(
	rows: () => readonly { id: string }[],
	query: () => string
) {
	let cursor = $state<RowCursor | null>(null);

	const cursorRow = $derived(indexOfCursor(rows(), query(), cursor));

	// Cleared rather than ignored, so rows that come back cannot revive a
	// highlight the user has stopped aiming at.
	$effect(() => {
		if (cursor !== null && cursorRow < 0) cursor = null;
	});

	function moveTo(id: string | null) {
		cursor = id === null ? null : { id, query: query() };
	}

	function moveActive(direction: 1 | -1) {
		const live = rows();
		const liveQuery = query();
		const last = live.length - 1;
		if (last < 0) return;
		// Steps from the row the cursor is really on, inside the update, so
		// two keys landing in one batch move two rows rather than one.
		const at = Math.max(indexOfCursor(live, liveQuery, cursor), 0);
		const next = Math.min(Math.max(at + direction, 0), last);
		cursor = { id: live[next].id, query: liveQuery };
	}

	return {
		get activeIndex() {
			return cursorRow < 0 ? 0 : cursorRow;
		},
		moveTo,
		moveActive
	};
}
