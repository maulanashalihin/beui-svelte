/**
 * Easing functions for Svelte transitions/tweens.
 *
 * `svelte/easing` ships preset curves only; beUI's tokens are specific
 * cubic-beziers (`lib/ease.ts`), so build them from their control points.
 * Positive x control points keep x(t) monotonic, which the Newton solve
 * below relies on.
 */
export function cubicBezier(
	p1x: number,
	p1y: number,
	p2x: number,
	p2y: number
): (t: number) => number {
	return (t: number) => {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		let x = t;
		for (let i = 0; i < 8; i++) {
			const cx = 3 * (1 - x) * (1 - x) * x * p1x + 3 * (1 - x) * x * x * p2x + x * x * x;
			const dx =
				3 * (1 - x) * (1 - x) * p1x + 6 * (1 - x) * x * (p2x - p1x) + 3 * x * x * (1 - p2x);
			const err = cx - t;
			if (Math.abs(err) < 1e-6) break;
			x -= err / dx;
		}
		return 3 * (1 - x) * (1 - x) * x * p1y + 3 * (1 - x) * x * x * p2y + x * x * x;
	};
}

/** beUI's EASE_OUT: cubic-bezier(0.16, 1, 0.3, 1). */
export const easeOut = cubicBezier(0.16, 1, 0.3, 1);
