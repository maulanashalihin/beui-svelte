/**
 * Close an open overlay on Escape or a pointerdown outside it.
 *
 * Port of beUI React's `useDismiss()`. Spike scope: the layer stack
 * (`lib/layers.ts` — only the innermost overlay answers Escape, focus-trap
 * awareness) is Phase 2 foundation work, so this port covers the tooltip's
 * own needs: Escape at once, outside press capture-phase, and an `isInside`
 * predicate for anchors/labels that live outside one element.
 */

/** What closed the overlay: Escape, a pointerdown outside it, or focus leaving it. */
export type DismissReason = 'escape' | 'pointer' | 'focus';

export interface DismissOptions {
	/** Whether the overlay is currently open. */
	open: () => boolean;
	/** Called with the dismissal reason. */
	onDismiss: (reason: DismissReason) => void;
	/** Return true for a target that counts as inside (anchor, label). */
	isInside: (target: Element) => boolean;
	/** Dismiss on Escape as well. Default true. */
	escape?: boolean;
	/** Dismiss on a pointerdown outside. Default true. */
	outsidePress?: boolean;
}

export function useDismiss({ open, onDismiss, isInside, escape = true, outsidePress = true }: DismissOptions) {
	$effect(() => {
		if (!open()) return;

		const onKey = (event: KeyboardEvent) => {
			if (!escape || event.key !== 'Escape') return;
			event.preventDefault();
			onDismiss('escape');
		};
		const onPointer = (event: PointerEvent) => {
			const target = event.target as Element | null;
			if (!target || isInside(target)) return;
			onDismiss('pointer');
		};

		window.addEventListener('keydown', onKey);
		if (outsidePress) window.addEventListener('pointerdown', onPointer, true);
		return () => {
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('pointerdown', onPointer, true);
		};
	});
}
