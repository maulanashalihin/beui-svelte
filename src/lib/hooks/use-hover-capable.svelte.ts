/**
 * True only on devices that have a true hover (mouse / trackpad).
 * Touch devices fire phantom `:hover` on tap that sticks until tap-elsewhere
 * — gate hover-only effects (scale lifts, magnetic pulls) behind this.
 *
 * Port of beUI React's `useHoverCapable()`.
 */
export function useHoverCapable(): { readonly current: boolean } {
	let current = $state(false);

	$effect(() => {
		if (typeof window === 'undefined' || !window.matchMedia) return;
		const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
		current = mq.matches;
		const update = () => (current = mq.matches);
		mq.addEventListener?.('change', update);
		return () => mq.removeEventListener?.('change', update);
	});

	return {
		get current() {
			return current;
		}
	};
}
