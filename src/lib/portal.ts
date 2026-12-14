/**
 * Move the node to the end of `<body>` on mount, remove it on destroy.
 *
 * Svelte has no built-in portal; overlays (tooltip labels) need one so a
 * transformed/clipped ancestor cannot trap a `position: fixed` layer.
 * Actions only run on the client, so this is SSR-safe by construction.
 */
export function portal(node: HTMLElement) {
	document.body.appendChild(node);
	return {
		destroy() {
			node.remove();
		}
	};
}
