import { useActiveOption } from './use-active-option.svelte';

/**
 * An option as it registers with its list. React carries the row's ref object;
 * Svelte carries a getter for the row element instead, so the registry can
 * scroll the active row into view without the row re-registering on mount
 * of its button.
 */
export interface RegisteredItem {
	value: string;
	label: string;
	keywords: string[];
	disabled: boolean;
	groupId: string | null;
	id: string;
	el: () => HTMLElement | null;
}

export type OptionFilter = (value: string, query: string, keywords: string[]) => boolean;

/** Fuzzy match: the query's characters appear in order in the value or a keyword. */
export const defaultOptionFilter: OptionFilter = (value, query, keywords) => {
	const needle = query.trim().toLocaleLowerCase();
	if (!needle) return true;

	const haystack = [value, ...keywords].join(' ').toLocaleLowerCase();
	let queryIndex = 0;
	for (const character of haystack) {
		if (character === needle[queryIndex]) queryIndex += 1;
		if (queryIndex === needle.length) return true;
	}
	return false;
};

/**
 * The options a searchable list registers, filtered by its query, with the
 * active option resolved during render and kept scrolled into view. Shared by
 * Combobox and Multi Select, which differ only in what a pick does. Port of
 * beUI React's `combobox/use-filtered-options.ts`.
 */
export function useFilteredOptions(opts: {
	open: () => boolean;
	query: () => string;
	/** The selected value the cursor starts on when the list opens. */
	value: () => string | undefined;
	filter: () => OptionFilter;
}) {
	let items = $state(new Map<string, RegisteredItem>());

	function registerItem(item: RegisteredItem) {
		const existing = items.get(item.value);
		if (
			existing?.label === item.label &&
			existing.disabled === item.disabled &&
			existing.id === item.id &&
			existing.el === item.el &&
			existing.groupId === item.groupId &&
			existing.keywords.join('\u0000') === item.keywords.join('\u0000')
		) {
			return;
		}
		const next = new Map(items);
		next.set(item.value, item);
		items = next;
	}

	function unregisterItem(itemValue: string) {
		if (!items.has(itemValue)) return;
		const next = new Map(items);
		next.delete(itemValue);
		items = next;
	}

	// The query the list filters by. Closing clears `query`, but the panel is
	// still on screen for its exit, so it keeps filtering by the query it was
	// open with rather than repopulating mid-collapse. The input already reads
	// `query` only while open, so nothing the user can see reads the other one.
	let openQuery = $state(opts.query());
	$effect(() => {
		if (opts.open()) openQuery = opts.query();
	});
	const listQuery = $derived(opts.open() ? opts.query() : openQuery);

	const visibleItems = $derived.by(() =>
		Array.from(items.values()).filter((item) =>
			opts.filter()(item.value, listQuery, [item.label, ...item.keywords])
		)
	);
	const enabledVisibleItems = $derived(visibleItems.filter((item) => !item.disabled));
	const visibleValues = $derived(new Set(visibleItems.map((item) => item.value)));
	const visibleGroupIds = $derived(new Set<string | null>(visibleItems.map((item) => item.groupId)));

	const active = useActiveOption({
		open: opts.open,
		query: () => listQuery,
		value: opts.value,
		enabledItems: () => enabledVisibleItems
	});

	$effect(() => {
		const activeValue = active.activeValue;
		if (!activeValue || !opts.open()) return;
		// Track the registry so a row that mounts after the highlight lands
		// on it still scrolls into view.
		const item = items.get(activeValue)?.el();
		const list = item?.closest<HTMLElement>("[role='listbox']");
		if (!item || !list) return;
		const itemRect = item.getBoundingClientRect();
		const listRect = list.getBoundingClientRect();
		if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
		else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
	});

	return {
		get items() {
			return items;
		},
		registerItem,
		unregisterItem,
		get listQuery() {
			return listQuery;
		},
		get visibleValues() {
			return visibleValues;
		},
		get visibleGroupIds() {
			return visibleGroupIds;
		},
		get visibleCount() {
			return visibleItems.length;
		},
		get activeValue() {
			return active.activeValue;
		},
		setActiveValue: active.setActiveValue,
		moveActive: active.moveActive,
		get activeItemId() {
			const activeValue = active.activeValue;
			return activeValue ? items.get(activeValue)?.id : undefined;
		}
	};
}
