/**
 * Where the keyboard or the pointer last moved to, stamped with the query it
 * was placed under. Which option is *active* is resolved during render, never
 * in an effect: a passive effect runs after the commit, so a list would
 * briefly have none of its options active, and a key arriving in that window
 * would move from nowhere onto the row it was already about to highlight.
 *
 * Port of beUI React's `combobox/use-active-option.ts`. It differs from
 * `useRowCursor` in two ways the searchable list needs: the fallback is the
 * selected option (not the first row), and steps wrap around the ends.
 */
type ActiveCursor = { value: string; query: string };

export interface ActiveOptionOptions {
	open: () => boolean;
	query: () => string;
	/** The selected value the highlight falls back to. */
	value: () => string | undefined;
	/** The enabled, visible options in list order - all this hook reads of them. */
	enabledItems: () => readonly { value: string }[];
}

const isEnabled = (
	enabledItems: readonly { value: string }[],
	candidate: string | undefined
): candidate is string =>
	candidate !== undefined && enabledItems.some((i) => i.value === candidate);

/**
 * The cursor's option, or null once the query or the result set it was placed
 * in has changed. A cursor that outlived either would steal Enter from the
 * row the user is aiming at. The result-set half costs something: a live
 * search that blanks its rows while fetching and returns the same ones loses
 * the moved highlight. That is deliberate - a highlight visibly back at the
 * top beats one silently in the wrong place.
 *
 * It is stamped with the query rather than with the identity of the visible
 * list because callers routinely pass an inline `filter`, which makes that
 * list a fresh array on every render.
 */
function liveCursorValue(
	cursor: ActiveCursor | null,
	query: string,
	enabledItems: readonly { value: string }[]
) {
	if (cursor === null || cursor.query !== query) return null;
	return isEnabled(enabledItems, cursor.value) ? cursor.value : null;
}

/**
 * Where the highlight sits with no live cursor: the selection if it can be
 * selected, otherwise the first option that can. Only enabled options qualify
 * - an active disabled option would point `aria-activedescendant` at a row
 * Enter then refuses to select.
 */
function fallbackActive(value: string | undefined, enabledItems: readonly { value: string }[]) {
	return isEnabled(enabledItems, value) ? value : (enabledItems[0]?.value ?? null);
}

export function useActiveOption(opts: ActiveOptionOptions) {
	let cursor = $state<ActiveCursor | null>(null);

	// Nothing is active until the list has been opened once. After that the
	// resolution below is already stable across a close - the list keeps
	// filtering by the query it was open with - so the highlight holds its row
	// through the exit without being frozen separately. `everOpened` latches
	// the first open; reading `open` alongside it keeps the very first open
	// frame active instead of waiting a flush for the latch.
	let everOpened = $state(opts.open());
	$effect(() => {
		if (opts.open()) everOpened = true;
	});

	const derived = $derived.by(() => {
		const query = opts.query();
		const enabledItems = opts.enabledItems();
		return liveCursorValue(cursor, query, enabledItems) ?? fallbackActive(opts.value(), enabledItems);
	});

	// Cleared rather than ignored: a value that reappears later cannot revive
	// a cursor the user has moved past.
	$effect(() => {
		if (cursor !== null && liveCursorValue(cursor, opts.query(), opts.enabledItems()) === null) {
			cursor = null;
		}
	});

	const activeValue = $derived(everOpened || opts.open() ? derived : null);

	function setActiveValue(next: string | null) {
		cursor = next === null ? null : { value: next, query: opts.query() };
	}

	// Steps from the option the cursor really resolves to, so that two keys
	// landing in one batch move two rows rather than one.
	function moveActive(direction: 1 | -1 | 'first' | 'last') {
		// While closed the list is still filtering by the query it was open
		// with, so a step taken now would be measured against rows the next
		// render replaces. Opening is the caller's job; stepping waits for it.
		if (!opts.open()) return;
		const rows = opts.enabledItems();
		const last = rows.length - 1;
		if (last < 0) {
			cursor = null;
			return;
		}
		const query = opts.query();
		const from =
			liveCursorValue(cursor, query, rows) ?? fallbackActive(opts.value(), rows);
		const at = rows.findIndex((item) => item.value === from);
		const index =
			direction === 'first'
				? 0
				: direction === 'last'
					? last
					: (at + direction + rows.length) % rows.length;
		cursor = { value: rows[index].value, query };
	}

	return {
		get activeValue() {
			return activeValue;
		},
		setActiveValue,
		moveActive
	};
}
