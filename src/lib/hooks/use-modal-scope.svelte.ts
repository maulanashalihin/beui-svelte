import { cycleTab, focusFirstIn } from '../focusable';
import { inLayerAbove, openLayer, ownsEscape, trapAbove, type Layer } from '../layers';
import { lockScroll } from '../scroll-lock';

const inertOwners = new Map<HTMLElement, { count: number; previous: boolean }>();

/**
 * A portal root owns sibling inertness and scroll locking until its open
 * state ends. Port of beUI React's `useModalScope()`.
 *
 * `root` is the portal container appended to `<body>`; everything else in the
 * body goes inert while open. Focus is trapped in `panel`, Escape closes via
 * `onClose` only when this scope is innermost.
 */
export function useModalScope(
	open: () => boolean,
	root: () => HTMLElement | null,
	panel: () => HTMLElement | null,
	onClose: () => void
) {
	$effect(() => {
		if (!open()) return;
		const rootEl = root();
		const panelEl = panel();
		if (!rootEl || !panelEl) return;

		const returnFocus =
			document.activeElement instanceof HTMLElement ? document.activeElement : null;
		const siblings = Array.from(document.body.children).filter(
			(element): element is HTMLElement =>
				element instanceof HTMLElement && element !== rootEl
		);
		for (const element of siblings) {
			const owner = inertOwners.get(element) ?? { count: 0, previous: element.inert };
			owner.count += 1;
			inertOwners.set(element, owner);
			element.inert = true;
		}
		const unlockScroll = lockScroll();
		const layer: Layer = {
			contains: (target) => Boolean(rootEl.contains(target)),
			traps: true
		};
		const closeLayer = openLayer(layer);
		focusFirstIn(panelEl);

		const onFocus = (event: FocusEvent) => {
			const target = event.target;
			if (!(target instanceof Node) || rootEl.inert) return;
			if (panelEl.contains(target)) return;
			if (inLayerAbove(layer, target) || trapAbove(layer)) return;
			focusFirstIn(panelEl);
		};
		const onKey = (event: KeyboardEvent) => {
			if (rootEl.inert) return;
			if (event.key === 'Escape') {
				if (!ownsEscape(layer, event)) return;
				event.preventDefault();
				event.stopPropagation();
				onClose();
				return;
			}
			const active = document.activeElement;
			if (event.defaultPrevented || (active && inLayerAbove(layer, active))) return;
			cycleTab(event, panelEl);
		};
		document.addEventListener('focusin', onFocus);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('focusin', onFocus);
			document.removeEventListener('keydown', onKey);
			closeLayer();
			for (const element of siblings) {
				const owner = inertOwners.get(element);
				if (owner && --owner.count === 0) {
					element.inert = owner.previous;
					inertOwners.delete(element);
				}
			}
			unlockScroll();
			if (returnFocus?.isConnected && !returnFocus.closest('[inert]'))
				returnFocus.focus({ preventScroll: true });
		};
	});
}
