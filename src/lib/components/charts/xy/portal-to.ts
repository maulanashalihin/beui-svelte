/**
 * Move the node into `target` (the plot overlay a chart tooltip belongs to),
 * keeping it in place until the target exists. Port of the React charts'
 * `createPortal(…, overlay)`.
 */
export function portalTo(node: HTMLElement, target: HTMLElement | null) {
	const place = (next: HTMLElement | null) => {
		const dest = next ?? node.parentElement;
		if (dest && node.parentElement !== dest) dest.appendChild(node);
	};
	place(target);
	return {
		update(next: HTMLElement | null) {
			place(next);
		},
		destroy() {
			node.remove();
		}
	};
}
