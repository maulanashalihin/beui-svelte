/**
 * Whether the user asked the OS to reduce motion.
 *
 * Svelte port of beUI React's `useReducedMotion()` (from `motion/react`):
 * CSS media queries cannot stop JS springs/transitions, so components read
 * this and drop movement (opacity/color transitions stay). Server renders
 * `false`; the client effect corrects it on mount.
 */
export function useReducedMotion(): { readonly current: boolean } {
	let current = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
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
