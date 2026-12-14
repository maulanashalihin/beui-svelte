import { untrack } from 'svelte';

/**
 * Open state for a disclosure that opens or closes itself when a status
 * changes: a tool result that opens while it runs, a todo list that folds
 * when the work completes. Controlled through `open`, or uncontrolled from
 * `defaultOpen`.
 *
 * Port of beUI React's `useStatusOpen()`. `decide(previous, next)` runs when
 * the status first changes and returns `true` to open, `false` to close, or
 * `undefined` to leave it. Unlike React's render-phase decide, the change
 * lands in the following effect commit.
 *
 * All inputs are getters so the holder follows prop changes; `setOpenProp`
 * writes a `$bindable()` open prop in the owner component.
 */
export interface UseStatusOpenOptions<Status> {
	/** The current status value. */
	status: () => Status;
	/** The status to treat as already seen at mount. Defaults to `status`. */
	initialStatus?: () => Status;
	/** Decide the next open state for a status change, or leave it. */
	decide: (previous: Status, next: Status) => boolean | undefined;
	/** Controlled open state; `undefined` means uncontrolled. */
	open: () => boolean | undefined;
	/** Writes the owner's bindable open prop. */
	setOpenProp: (open: boolean) => void;
	/** Initial open state when uncontrolled. */
	defaultOpen: () => boolean;
	/** Called with the new open state whenever this holder changes it. */
	onOpenChange?: (open: boolean) => void;
}

export function useStatusOpen<Status>(options: UseStatusOpenOptions<Status>) {
	const { status, initialStatus, decide, open, setOpenProp, defaultOpen, onOpenChange } = options;

	let internalOpen = $state(untrack(() => defaultOpen()));
	let seen = $state<Status>(untrack(() => (initialStatus ? initialStatus() : status())));

	const current = $derived(open() === undefined ? internalOpen : (open() as boolean));

	function apply(next: boolean) {
		if (open() === undefined) internalOpen = next;
		else setOpenProp(next);
	}

	function set(next: boolean) {
		apply(next);
		onOpenChange?.(next);
	}

	$effect(() => {
		const next = status();
		if (next === seen) return;
		const previous = seen;
		seen = next;
		const wanted = decide(previous, next);
		if (wanted === undefined || wanted === current) return;
		apply(wanted);
		onOpenChange?.(wanted);
	});

	return {
		get current() {
			return current;
		},
		set
	};
}
