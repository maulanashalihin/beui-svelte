export interface InViewOptions {
	/** Only fire the first time the element enters. Default: true */
	once?: boolean;
	/** Fraction of the element visible to count as in view (0 to 1). Default: 0.6-ish per caller */
	amount?: number;
	/** IntersectionObserver root margin, e.g. `"100px"`. */
	margin?: string;
	/** Scroll container to observe against. Defaults to the viewport. */
	root?: () => Element | null;
}

/**
 * Whether an element has entered the viewport. Port of motion's `useInView`.
 * The getter is re-read when the element binding changes; `once` stops
 * observing after the first entry.
 */
export function useInView(element: () => HTMLElement | null, options: InViewOptions = {}) {
	const { once = true, amount = 0.6, margin, root } = options;
	let inView = $state(false);

	$effect(() => {
		const el = element();
		if (!el) return;
		if (typeof IntersectionObserver === 'undefined') {
			inView = true;
			return;
		}
		if (once && inView) return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						inView = true;
						if (once) observer.disconnect();
					} else if (!once) {
						inView = false;
					}
				}
			},
			{ threshold: amount, rootMargin: margin, root: root?.() ?? null }
		);
		observer.observe(el);
		return () => observer.disconnect();
	});

	return {
		get current() {
			return inView;
		}
	};
}
