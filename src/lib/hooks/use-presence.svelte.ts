/**
 * Mount lifetime for an overlay with an exit animation. Port of beUI React's
 * `PresenceGate` contract.
 *
 * `present` stays true from open until the exit has played (`exitMs` after
 * `open` turns false), so the outro can play before unmount. `isPresent` is
 * false from the moment closing starts: gate interaction on it, not on
 * `open` — during the exit the chrome is still the topmost element, so
 * pointer events, focus order and accessibility exposure (`inert`) release
 * in the same commit that starts the exit while the visual exit continues.
 */
export function usePresence(open: () => boolean, exitMs: () => number = () => 160) {
	let present = $state(false);

	$effect(() => {
		if (open()) {
			present = true;
			return;
		}
		if (!present) return;
		const timer = setTimeout(() => (present = false), exitMs());
		return () => clearTimeout(timer);
	});

	return {
		get present() {
			return present;
		},
		get isPresent() {
			return open();
		},
		/** Spread onto every layer that takes pointer events: `style="pointer-events: …"`. */
		get gateStyle() {
			return `pointer-events: ${open() ? 'auto' : 'none'};`;
		}
	};
}
