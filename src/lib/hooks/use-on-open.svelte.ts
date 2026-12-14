/**
 * Runs `start` in the same flush in which `open` becomes true.
 *
 * Opening a list starts a fresh session — an empty query, the highlight back
 * at the top — and that is a resolution, not a side effect: an effect that
 * ran a tick later would leave the new session carrying the last one's state
 * for a window in which a key press can land.
 *
 * `start` may only set state belonging to the calling component. Anything
 * that reaches outside it (a consumer callback, a DOM write, moving focus)
 * belongs in an effect keyed to `open`.
 */
export function useOnOpen(open: () => boolean, start: () => void) {
	$effect(() => {
		if (open()) start();
	});
}
