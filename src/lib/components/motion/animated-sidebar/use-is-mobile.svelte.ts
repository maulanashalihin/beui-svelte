/**
 * Whether the viewport is at the mobile breakpoint (`max-width: 767px`).
 *
 * Port of beUI React's `useIsMobile()`: server renders `false`, the client
 * effect corrects it on mount and follows the media query afterwards.
 */
const MOBILE_QUERY = '(max-width: 767px)';

export function useIsMobile(): { readonly current: boolean } {
	let current = $state(false);

	$effect(() => {
		if (typeof window === 'undefined' || !window.matchMedia) return;
		const mq = window.matchMedia(MOBILE_QUERY);
		current = mq.matches;
		const update = () => (current = mq.matches);
		mq.addEventListener('change', update);
		return () => mq.removeEventListener('change', update);
	});

	return {
		get current() {
			return current;
		}
	};
}
