import { untrack } from 'svelte';
import { Spring } from 'svelte/motion';
import { SPRING_GLIDE } from '../../../ease';
import { clamp } from '../../../color';
import { capturePointer, releasePointer } from '../../../touch';

/**
 * A critically damped glide spring following `getTarget` (React's
 * `useSpring(target, SPRING_GLIDE)`): the thumb rides the pointer butterily
 * and never rebounds off an end. Under reduced motion it jumps.
 */
export function createGlide(getTarget: () => number, getReduce: () => boolean): Spring<number> {
	const spring = new Spring(untrack(getTarget), {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	$effect(() => {
		const target = getTarget();
		if (getReduce()) {
			void spring.set(target, { instant: true });
		} else {
			spring.target = target;
		}
	});
	return spring;
}

/** Arrow, Page and Home/End stepping. Returns the delta, or null when unhandled. */
export function keyStep(
	event: KeyboardEvent,
	big: number
): { axis: 'x' | 'y'; delta: number } | 'min' | 'max' | null {
	const step = event.shiftKey ? big : 1;
	switch (event.key) {
		case 'ArrowRight':
			return { axis: 'x', delta: step };
		case 'ArrowLeft':
			return { axis: 'x', delta: -step };
		case 'ArrowUp':
			return { axis: 'y', delta: step };
		case 'ArrowDown':
			return { axis: 'y', delta: -step };
		case 'PageUp':
			return { axis: 'y', delta: big };
		case 'PageDown':
			return { axis: 'y', delta: -big };
		case 'Home':
			return 'min';
		case 'End':
			return 'max';
		default:
			return null;
	}
}

export interface ColorDragOptions {
	/** Normalized 0..1 point inside the rail. */
	onPoint: (x: number, y: number) => void;
	onEnd: () => void;
	disabled: () => boolean;
	railEl: () => HTMLElement | null;
	thumbEl: () => HTMLElement | null;
}

/** Pointer capture, focus-on-grab and normalized points for rails and the area. */
export function useColorDrag(opts: ColorDragOptions) {
	let draggingNow = $state(false);
	let draggingRef = false;

	function point(event: PointerEvent) {
		const rect = opts.railEl()?.getBoundingClientRect();
		if (!rect || rect.width === 0 || rect.height === 0) return;
		opts.onPoint(
			clamp((event.clientX - rect.left) / rect.width, 0, 1),
			clamp((event.clientY - rect.top) / rect.height, 0, 1)
		);
	}

	function end(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!draggingRef) return;
		releasePointer(event.currentTarget, event.pointerId);
		draggingRef = false;
		draggingNow = false;
		opts.onEnd();
	}

	return {
		get dragging() {
			return draggingNow;
		},
		onPointerDown(event: PointerEvent & { currentTarget: HTMLElement }) {
			if (opts.disabled() || event.button !== 0) return;
			draggingRef = true;
			draggingNow = true;
			capturePointer(event.currentTarget, event.pointerId);
			opts.thumbEl()?.focus({ preventScroll: true });
			point(event);
		},
		onPointerMove(event: PointerEvent) {
			if (draggingRef) point(event);
		},
		onPointerUp: end,
		onPointerCancel: end
	};
}
