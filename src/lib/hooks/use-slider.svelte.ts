import { untrack } from 'svelte';
import { capturePointer, releasePointer } from '../touch';
import { useSound } from './use-sound.svelte';
import { tickSound } from '../sounds/tick';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Nearest legal value on [min, max] for the given step. max counts as a
 * candidate when the step does not divide the range, so a pointer near the end
 * does not snap back onto the last whole step. */
export function snapSliderValue(next: number, min: number, max: number, step: number): number {
	if (!(max > min)) return min;
	if (!(step > 0)) return clamp(next, min, max);
	const whole = Math.floor(Number(((max - min) / step).toFixed(6)));
	const lastWhole = Number((min + whole * step).toFixed(6));
	const toGrid = clamp(Math.round((next - min) / step) * step + min, min, lastWhole);
	const snapped =
		lastWhole < max && Math.abs(next - max) <= Math.abs(next - toGrid) ? max : toGrid;
	return Number(snapped.toFixed(6));
}

export interface SliderOptions {
	/** The current value getter, for controlled use. */
	value?: () => number | undefined;
	/** Called with the snapped value whenever a drag or key press changes it. */
	onValueChange?: (value: number) => void;
	/** Lowest value on the track. Default: 0 */
	min?: () => number;
	/** Highest value on the track. Default: 100 */
	max?: () => number;
	/** Increment values snap to when dragging or using arrow keys. Default: 1 */
	step?: () => number;
	/** Ignores pointer and keyboard input. Default: false */
	disabled?: () => boolean;
	/** Play a tiny tick per step, higher toward the max. Off by default. */
	sound?: () => boolean;
}

// A fast drag crosses many steps per frame; one tick per this many ms keeps
// it a texture rather than a buzz.
const TICK_GAP_MS = 35;

/**
 * Shared value + input plumbing for slider designs: controlled/uncontrolled
 * value, step snapping, pointer-capture drag along a track and arrow-key
 * control. Port of beUI React's `useSlider()`; visuals live in the component.
 * The component owns the value state (bindable prop pattern) and passes a
 * setter via `setValue`.
 */
export function useSlider(opts: {
	value: () => number;
	setValue: (next: number) => void;
	onValueChange?: (value: number) => void;
	min?: () => number;
	max?: () => number;
	step?: () => number;
	disabled?: () => boolean;
	sound?: () => boolean;
	trackEl: () => HTMLElement | null;
	handleEl: () => HTMLElement | null;
}) {
	const lo = $derived(opts.min?.() ?? 0);
	const hiRaw = $derived(opts.max?.() ?? 100);
	const hi = $derived(hiRaw > lo ? hiRaw : lo);
	const stride = $derived((opts.step?.() ?? 1) > 0 ? (opts.step?.() ?? 1) : 1);
	const disabled = $derived(opts.disabled?.() ?? false);

	const current = $derived(clamp(opts.value(), lo, hi));
	const percent = $derived(hi > lo ? ((current - lo) / (hi - lo)) * 100 : 0);

	const playTick = useSound(tickSound, { enabled: () => opts.sound?.() ?? false });
	let tickState = { value: untrack(() => current), at: 0 };
	let draggingRef = false;
	let dragging = $state(false);

	$effect(() => {
		if (!draggingRef) tickState.value = current;
	});

	function commit(next: number) {
		const clean = snapSliderValue(next, lo, hi, stride);
		const now = performance.now();
		if (clean !== tickState.value && now - tickState.at >= TICK_GAP_MS) {
			tickState.value = clean;
			tickState.at = now;
			playTick({ pitch: 0.85 + 0.35 * (hi > lo ? (clean - lo) / (hi - lo) : 0) });
		}
		opts.setValue(clean);
		opts.onValueChange?.(clean);
	}

	function commitFromX(clientX: number) {
		const rect = opts.trackEl()?.getBoundingClientRect();
		if (!rect || rect.width === 0) return;
		const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
		commit(lo + ratio * (hi - lo));
	}

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled) return;
		draggingRef = true;
		dragging = true;
		capturePointer(event.currentTarget, event.pointerId);
		// A click on the track should land keyboard focus on the handle.
		opts.handleEl()?.focus({ preventScroll: true });
		commitFromX(event.clientX);
	}

	function onPointerMove(event: PointerEvent) {
		if (!draggingRef || disabled) return;
		commitFromX(event.clientX);
	}

	function endDrag(event: PointerEvent & { currentTarget: HTMLElement }) {
		releasePointer(event.currentTarget, event.pointerId);
		draggingRef = false;
		dragging = false;
	}

	function onKeyDown(event: KeyboardEvent) {
		if (disabled) return;
		const map: Record<string, number> = {
			ArrowRight: current + stride,
			ArrowUp: current + stride,
			ArrowLeft: current - stride,
			ArrowDown: current - stride,
			PageUp: current + stride * 10,
			PageDown: current - stride * 10,
			Home: lo,
			End: hi
		};
		if (event.key in map) {
			event.preventDefault();
			commit(map[event.key]);
		}
	}

	return {
		get current() {
			return current;
		},
		get percent() {
			return percent;
		},
		get dragging() {
			return dragging;
		},
		get min() {
			return lo;
		},
		get max() {
			return hi;
		},
		get step() {
			return stride;
		},
		commit,
		onPointerDown,
		onPointerMove,
		onPointerUp: endDrag,
		onPointerCancel: endDrag,
		onLostPointerCapture: endDrag,
		onKeyDown
	};
}
