/**
 * The natural size of whatever the island shows, so the shell can spring its
 * real width and height to it (no scale, so text never stretches). Measured
 * once before paint effects run, then on every resize as content swaps.
 * Port of beUI React's `useContentSize()`; the returned `attach` action
 * replaces React's ref callback.
 */
export function useContentSize<T extends HTMLElement>() {
	let node = $state<T | null>(null);
	let size = $state<{ width: number; height: number } | null>(null);

	$effect(() => {
		const element = node;
		if (!element) return;
		const measure = () => {
			const next = { width: element.offsetWidth, height: element.offsetHeight };
			if (size?.width !== next.width || size?.height !== next.height) size = next;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	});

	function attach(element: T) {
		node = element;
		return {
			destroy() {
				if (node === element) {
					node = null;
					size = null;
				}
			}
		};
	}

	return {
		attach,
		get size() {
			return size;
		}
	};
}
