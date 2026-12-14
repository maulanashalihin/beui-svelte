/**
 * A value that is controlled when `value` is defined and uncontrolled
 * otherwise. Port of beUI React's `useControllable()`.
 *
 * For components whose public API is `bind:value` this is unnecessary (the
 * bindable prop is the state) — it serves controlled-without-bind cases and
 * internal sub-state. `value` is a getter so the holder follows prop changes.
 */
export function useControllable<T>(
	value: () => T | undefined,
	defaultValue: T,
	onChange?: (next: T) => void
) {
	let internal = $state<T>(defaultValue);

	const current = $derived(value() === undefined ? internal : (value() as T));

	function set(next: T) {
		const controlled = value();
		if (controlled === undefined) internal = next;
		if ((controlled === undefined ? internal : controlled) !== next) onChange?.(next);
		if (controlled === undefined) internal = next;
	}

	return {
		get current() {
			return current;
		},
		set,
		setInternal: (next: T) => {
			internal = next;
		}
	};
}
