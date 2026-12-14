import { untrack } from 'svelte';
import { useControllable } from '../../../hooks/use-controllable.svelte';

export { useControllable };

export interface UseInspectionOptions {
	/** Category ids in display order (getter, read reactively). */
	ids: () => readonly string[];
	/** Controlled inspected id. `undefined` means uncontrolled. */
	activeId?: () => string | null | undefined;
	/** The initially inspected id when uncontrolled. Default: null */
	defaultActiveId?: string | null;
	/** Called with the id, or `null`, when the inspected id changes. */
	onActiveChange?: (id: string | null) => void;
}

/**
 * The inspected category is held by id and resolved against `ids`, so a
 * category that leaves the data clears the cursor instead of landing on a
 * neighbour, and one that comes back cannot revive it.
 */
export function useInspection({
	ids,
	activeId,
	defaultActiveId = null,
	onActiveChange
}: UseInspectionOptions) {
	const ctrl = useControllable<string | null>(
		activeId ?? (() => undefined),
		defaultActiveId,
		onActiveChange
	);
	const activeIndex = $derived.by(() => {
		const requested = ctrl.current;
		return requested === null ? -1 : ids().indexOf(requested);
	});
	const resolvedId = $derived(activeIndex >= 0 ? ctrl.current : null);
	// A vanished id clears the internal request (the derived above already
	// hides it for this frame), so its return cannot revive the cursor.
	$effect(() => {
		const requested = ctrl.current;
		if (requested !== null && !ids().includes(requested)) ctrl.setInternal(null);
	});
	let open = $state(false);
	// A finger on the plot: inspection marks follow it directly instead of gliding.
	let touching = $state(false);
	let plotEl = $state<HTMLElement | null>(null);
	const tooltipId = untrack(() => `beui-xy-tooltip-${Math.random().toString(36).slice(2, 10)}`);
	return {
		get activeId() {
			return resolvedId;
		},
		get activeIndex() {
			return activeIndex;
		},
		setActive: (id: string | null) => ctrl.set(id),
		get open() {
			return open;
		},
		setOpen: (next: boolean) => {
			open = next;
		},
		get touching() {
			return touching;
		},
		setTouching: (next: boolean) => {
			touching = next;
		},
		get plotEl() {
			return plotEl;
		},
		setPlotEl: (el: HTMLElement | null) => {
			plotEl = el;
		},
		tooltipId
	};
}
