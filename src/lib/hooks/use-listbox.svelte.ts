import { useOnOpen } from './use-on-open.svelte';
import { useRowCursor } from './use-row-cursor.svelte';

export interface ListboxRow {
	id: string;
	label: string;
	disabled?: boolean;
}

// How long typed characters keep building one typeahead query.
const TYPEAHEAD_MS = 500;

/**
 * Keyboard model for a popup listbox whose options are focusable buttons.
 * Port of beUI React's `useListbox()`.
 *
 * The active option is resolved during render through `useRowCursor`, so the
 * roving `tabIndex` and the next key press always agree with what is on
 * screen. Opening starts on the selected option, or the first enabled one.
 * DOM focus follows the active option while the list is open; each option
 * carries its id in `data-listbox-id` so the list can find it.
 */
export function useListbox(opts: {
	open: () => boolean;
	rows: () => readonly ListboxRow[];
	selected: () => string | undefined;
	list: () => HTMLElement | null;
}) {
	const enabled = $derived(opts.rows().filter((row) => !row.disabled));
	const cursor = useRowCursor(() => enabled, () => '');
	useOnOpen(opts.open, () =>
		cursor.moveTo(
			enabled.some((row) => row.id === opts.selected()) ? (opts.selected() ?? null) : null
		)
	);
	const activeId = $derived(enabled[cursor.activeIndex]?.id);

	let typed = { text: '', at: 0 };
	// A list rendered open does not take focus from the page on mount; focus
	// follows only once it has been opened, or once focus is already inside.
	let openedOnMount = opts.open();

	$effect(() => {
		if (!opts.open()) openedOnMount = false;
	});

	$effect(() => {
		if (!opts.open() || activeId === undefined) return;
		const listEl = opts.list();
		if (openedOnMount && !listEl?.contains(document.activeElement)) return;
		const option = Array.from(
			listEl?.querySelectorAll<HTMLElement>('[data-listbox-id]') ?? []
		).find((element) => element.dataset.listboxId === activeId);
		option?.focus({ preventScroll: false });
	});

	function onKeyDown(event: KeyboardEvent) {
		const { key } = event;
		if (key === 'ArrowDown' || key === 'ArrowUp') {
			event.preventDefault();
			cursor.moveActive(key === 'ArrowDown' ? 1 : -1);
		} else if (key === 'Home' || key === 'End') {
			event.preventDefault();
			const row = key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
			if (row) cursor.moveTo(row.id);
		} else if (
			key.length === 1 &&
			key !== ' ' &&
			!event.ctrlKey &&
			!event.metaKey &&
			!event.altKey
		) {
			const now = Date.now();
			const char = key.toLowerCase();
			const text = now - typed.at < TYPEAHEAD_MS ? typed.text + char : char;
			typed = { text, at: now };
			// A repeated single letter cycles through the options that start with it.
			const from = text.length === 1 ? cursor.activeIndex + 1 : cursor.activeIndex;
			for (let step = 0; step < enabled.length; step++) {
				const row = enabled[(from + step) % enabled.length];
				if (row.label.toLowerCase().startsWith(text)) {
					cursor.moveTo(row.id);
					break;
				}
			}
		}
	}

	return {
		get activeId() {
			return activeId;
		},
		onKeyDown,
		moveTo: cursor.moveTo
	};
}
