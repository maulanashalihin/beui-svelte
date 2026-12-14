/**
 * The pointer gesture behind a click, recorded where the click cannot report
 * it. A `click` carries no `pointerType` in the engines that matter, so the
 * `pointerdown` before it is the only thing that says which input activated
 * the control — and whether one did at all, since keyboard activation
 * synthesizes a click with no pointer behind it.
 *
 * State goes in with the record because a click reports that no better: a
 * browser that focuses a control on contact can open the very panel the tap
 * was meant to open, and reading "is it open" at click time then undoes it.
 * What the gesture started against is what it acts on.
 *
 * Port of beUI React's `useTapGesture()`. Record is spent by one click
 * (`take`) and dropped by everything else (`drop`): `pointercancel`, keydown.
 */

export interface TapRecord<S> {
	/** Which input started the gesture. */
	pointerType: string;
	/** What the surface was showing when it started. */
	state: S;
}

export interface TapGesture<S> {
	/** Record the gesture a pointerdown starts, with the state it starts in. */
	start: (event: { pointerType: string }, state: S) => void;
	/** Read the record and clear it. `null` when no pointer is behind this click. */
	take: () => TapRecord<S> | null;
	/** Drop the record: this gesture will never spend it on a click. */
	drop: () => void;
}

export function createTapGesture<S>(): TapGesture<S> {
	let record: TapRecord<S> | null = null;

	return {
		start: (event, state) => {
			record = { pointerType: event.pointerType, state };
		},
		take: () => {
			const spent = record;
			record = null;
			return spent;
		},
		drop: () => {
			record = null;
		}
	};
}
