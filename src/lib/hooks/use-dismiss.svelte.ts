import { inLayerAbove, openLayer, ownsEscape, type Layer } from '../layers';

/**
 * What the dismissing gesture does to the control it landed on.
 *
 * `"pass-through"` is the platform norm (native popover light-dismiss): the
 * tap closes the overlay *and* activates whatever was under it. Use
 * `"consume"` where the open overlay sits over or beside controls that would
 * be costly to trigger by accident.
 */
export type DismissBehavior = 'pass-through' | 'consume';

/** What closed the overlay: Escape, a pointerdown outside it, or focus leaving it. */
export type DismissReason = 'escape' | 'pointer' | 'focus';

export interface DismissOptions {
	/** Whether the overlay is currently open (read reactively). */
	open: () => boolean;
	/** Called with the dismissal reason. */
	onDismiss: (reason: DismissReason) => void;
	/**
	 * Whether `target` counts as inside for this dismissal (anchor, label).
	 * Return true for an outside target that should *not* dismiss.
	 */
	isInside?: (target: Element) => boolean;
	/** Element other overlays treat as part of this layer for outside presses and focus traps. */
	layerEl?: () => HTMLElement | SVGElement | null;
	/** Default `"pass-through"`. */
	behavior?: DismissBehavior;
	/** Dismiss on Escape as well. Default true. */
	escape?: boolean;
	/** Dismiss when focus moves outside. Default false. */
	focusOutside?: boolean;
	/** Dismiss on a pointerdown outside. Default true. */
	outsidePress?: boolean;
}

// preventDefault on pointerdown does not suppress the click that follows, so
// consuming a gesture means swallowing that click itself. The swallower
// deliberately outlives the effect that installed it. It releases on that
// click, or on the next gesture/keydown, so it can never eat a later one.
function consumeActivation(source: Event) {
	const swallow = (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		release();
	};
	const restart = (event: Event) => {
		if (event !== source) release();
	};
	const release = () => {
		window.removeEventListener('click', swallow, true);
		window.removeEventListener('pointerdown', restart, true);
		window.removeEventListener('pointercancel', restart, true);
		window.removeEventListener('keydown', release, true);
	};
	window.addEventListener('click', swallow, true);
	window.addEventListener('pointerdown', restart, true);
	window.addEventListener('pointercancel', restart, true);
	window.addEventListener('keydown', release, true);
}

/**
 * Close an open overlay on Escape or a pointerdown outside it. Port of beUI
 * React's `useDismiss()`, including the layer stack: only the innermost open
 * overlay answers Escape.
 *
 * The spike's tooltip-friendly shape (`isInside`) is kept; dialogs/menus pass
 * `layerEl` for the panel other overlays should recognize as the boundary.
 */
export function useDismiss({
	open,
	onDismiss,
	isInside,
	layerEl,
	behavior = 'pass-through',
	escape: dismissOnEscape = true,
	focusOutside = false,
	outsidePress = true
}: DismissOptions) {
	$effect(() => {
		if (!open()) return;

		const inside = (target: Node) =>
			Boolean(layerEl?.()?.contains(target)) ||
			(target instanceof Element && Boolean(isInside?.(target)));
		const layer: Layer = {
			contains: layerEl
				? (target) => Boolean(layerEl()?.contains(target))
				: inside,
			escape: dismissOnEscape
		};
		const closeLayer = openLayer(layer);

		const onKey = (event: KeyboardEvent) => {
			if (!dismissOnEscape || event.key !== 'Escape' || !ownsEscape(layer, event)) return;
			event.preventDefault();
			onDismiss('escape');
		};
		const onPointer = (event: PointerEvent) => {
			const target = event.target as Element | null;
			if (!target || inside(target)) return;
			// A press in an overlay opened on top of this one belongs to that overlay.
			if (inLayerAbove(layer, target)) return;
			if (behavior === 'consume') consumeActivation(event);
			onDismiss('pointer');
		};
		const onFocus = (event: FocusEvent) => {
			const target = event.target;
			if (target instanceof Node && !inside(target)) onDismiss('focus');
		};

		window.addEventListener('keydown', onKey);
		if (outsidePress) window.addEventListener('pointerdown', onPointer, true);
		if (focusOutside) window.addEventListener('focusin', onFocus);
		return () => {
			closeLayer();
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('pointerdown', onPointer, true);
			window.removeEventListener('focusin', onFocus);
		};
	});
}
