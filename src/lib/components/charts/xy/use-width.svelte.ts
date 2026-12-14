export type ElementSize = { width: number; height: number };

/**
 * Keeps `setSize` at the element's rendered size. Zero sizes (a hidden plot) are
 * skipped. Port of beUI React's `useElementSize()` — the ref becomes a getter,
 * matching `useInView`'s Svelte signature.
 */
export function useElementSize(
	getEl: () => HTMLElement | null,
	setSize: (size: ElementSize) => void
) {
	$effect(() => {
		const node = getEl();
		if (!node) return;
		const measure = () => {
			const { width, height } = node.getBoundingClientRect();
			if (width > 0 && height > 0) setSize({ width, height });
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});
}

/** Pixel geometry keeps dots round and strokes even; nothing renders before the first measure. */
export function useElementWidth<T extends HTMLElement = HTMLElement>(getEl: () => T | null) {
	let width = $state(0);
	$effect(() => {
		const node = getEl();
		if (!node) return;
		const update = () => {
			width = node.clientWidth;
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(node);
		return () => observer.disconnect();
	});
	return {
		get width() {
			return width;
		}
	};
}
