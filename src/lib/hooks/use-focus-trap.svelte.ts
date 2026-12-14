import { cycleTab, focusFirstIn } from '../focusable';
import { inLayerAbove, openLayer, ownsEscape, trapAbove, type Layer } from '../layers';

export interface FocusTrapOptions {
	/** Called on Escape while this is the innermost open layer. */
	onEscape?: () => void;
}

/**
 * Moves focus into `panel` when `open` turns true, keeps Tab cycling inside
 * it, pulls focus back if it lands outside, and returns focus to whatever
 * held it before opening once `open` turns false. Port of beUI React's
 * `useFocusTrap()`.
 *
 * Give the panel `tabindex={-1}` so it can take focus when it holds nothing
 * focusable. Pass `open` as a getter so the trap follows reactive state.
 */
export function useFocusTrap(
	open: () => boolean,
	panel: () => HTMLElement | null,
	{ onEscape }: FocusTrapOptions = {}
) {
	$effect(() => {
		if (!open()) return;
		const panelEl = panel();
		if (!panelEl) return;

		const layer: Layer = {
			contains: (target) => Boolean(panelEl.contains(target)),
			traps: true,
			get escape() {
				return Boolean(onEscape);
			}
		};
		const closeLayer = openLayer(layer);
		const returnFocus =
			document.activeElement instanceof HTMLElement ? document.activeElement : null;
		if (!panelEl.contains(document.activeElement)) focusFirstIn(panelEl);

		const onFocus = (event: FocusEvent) => {
			const target = event.target;
			if (!(target instanceof Node)) return;
			if (panelEl.closest('[inert]') || panelEl.contains(target)) return;
			if (inLayerAbove(layer, target) || trapAbove(layer)) return;
			focusFirstIn(panelEl);
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				if (!onEscape || !ownsEscape(layer, event)) return;
				event.preventDefault();
				onEscape();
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
			if (returnFocus?.isConnected && !returnFocus.closest('[inert]'))
				returnFocus.focus({ preventScroll: true });
		};
	});
}
