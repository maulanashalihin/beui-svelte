import { Spring } from 'svelte/motion';
import { untrack } from 'svelte';
import { SPRING_LAYOUT } from '../../../ease';

export type BumpPosition = { x: Spring<number>; y: Spring<number> };
export type BumpTarget = { key: string; x: number; y: number };
export const pointKey = (series: string, period: string) => JSON.stringify([series, period]);

const opts = {
	stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
	damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
};

/**
 * One spring pair per point, keyed by identity, synced to the latest targets.
 * The curves, dots, and end labels all read these exact same animated
 * coordinates. Hover/focus renders do not restart a running transition:
 * only new geometry does.
 */
export function useBumpGeometry(getTargets: () => BumpTarget[], getReduce: () => boolean) {
	let positions = $state(new Map<string, BumpPosition>());

	$effect(() => {
		const targets = getTargets();
		const red = getReduce();
		let changed = false;
		const next = new Map<string, BumpPosition>();
		for (const target of targets) {
			const existing = untrack(() => positions.get(target.key));
			if (existing) {
				next.set(target.key, existing);
				if (red) {
					void existing.x.set(target.x, { instant: true });
					void existing.y.set(target.y, { instant: true });
				} else {
					void existing.x.set(target.x, { instant: true });
					void existing.y.set(target.y, { instant: true });
				}
			} else {
				next.set(target.key, {
					x: new Spring(target.x, opts),
					y: new Spring(target.y, opts)
				});
				changed = true;
			}
		}
		if (changed || next.size !== untrack(() => positions.size)) positions = next;
	});

	return {
		get(key: string) {
			return positions.get(key);
		},
		has(key: string) {
			return positions.has(key);
		}
	};
}
