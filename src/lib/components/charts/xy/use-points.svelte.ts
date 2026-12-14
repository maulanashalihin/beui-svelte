import { untrack } from 'svelte';
import { Spring } from 'svelte/motion';
import { SPRING_LAYOUT } from '../../../ease';

export type XYAnimatedPoint = { x: Spring<number>; y: Spring<number> };
export type XYPointTarget = { key: string; x: number; y: number };

const OPTS = {
	stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
	damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
};

/**
 * One spring per coordinate, keyed by identity. Paths, dots and fills read the
 * same values, so a data change morphs every mark together. A resize jumps:
 * the data didn't change, so nothing should appear to move.
 */
export function useAnimatedPoints(
	getTargets: () => readonly XYPointTarget[],
	getReduce: () => boolean,
	getWidth: () => number
) {
	// Previous springs by key, rebuilt synchronously in the derived so a
	// shape change never renders a frame against the stale map.
	let previous = new Map<string, XYAnimatedPoint>();
	const points = $derived.by(() => {
		const targets = getTargets();
		const next = new Map<string, XYAnimatedPoint>();
		for (const target of targets) {
			next.set(
				target.key,
				previous.get(target.key) ?? {
					x: new Spring(target.x, OPTS),
					y: new Spring(target.y, OPTS)
				}
			);
		}
		previous = next;
		return next;
	});

	let lastWidth = untrack(() => getWidth());
	$effect(() => {
		const targets = getTargets();
		const reduce = getReduce();
		const width = getWidth();
		const resized = lastWidth !== width;
		lastWidth = width;
		const map = points;
		for (const target of targets) {
			const point = map.get(target.key);
			if (!point) continue;
			if (reduce || resized) {
				void point.x.set(target.x, { instant: true });
				void point.y.set(target.y, { instant: true });
			} else {
				point.x.target = target.x;
				point.y.target = target.y;
			}
		}
	});

	return {
		get points() {
			return points;
		}
	};
}
