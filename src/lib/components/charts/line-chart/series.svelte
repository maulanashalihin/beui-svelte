<script lang="ts" module>
	import type { XYAnimatedPoint } from '../xy/use-points.svelte';
	import type { XYRow } from '../xy/model';
	import type { XYCurve } from '../xy/path';

	export type { XYAnimatedPoint };

	export interface LineChartSeriesProps {
		/** Series row to draw. */
		row: XYRow;
		/** Animated points aligned with the row's values (`null` for gaps). */
		points: readonly (XYAnimatedPoint | null)[];
		/** Animated baseline point (its y closes the area fill). */
		baseline: XYAnimatedPoint;
		/** How points are joined. */
		curve: XYCurve;
		/** Fill the area under the line with a fading gradient. */
		area: boolean;
		/** Gradient fill opacity at the line. */
		fillOpacity: number;
		/** Stroke width in px. */
		strokeWidth: number;
		/** Whether the series is hidden (fades out). */
		hidden: boolean;
		/** Whether another series is highlighted (fades back). */
		dimmed: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import type { XYPathPoint } from '../xy/path';
	import { areaPath, linePath } from '../xy/path';

	let {
		row,
		points,
		baseline,
		curve,
		area,
		fillOpacity,
		strokeWidth,
		hidden,
		dimmed
	}: LineChartSeriesProps = $props();

	const gradientId = untrack(
		() => `beui-line-series-${Math.random().toString(36).slice(2, 10)}`
	);

	// SVG geometry has to reshape with the data; no transform of the whole path can express it.
	const coords = $derived.by(() => {
		const out: XYPathPoint[] = points.map((point) =>
			point ? { x: point.x.current, y: point.y.current } : null
		);
		return { points: out, baselineY: baseline.y.current };
	});
	const lineD = $derived(linePath(coords.points, curve));
	const fillD = $derived(areaPath(coords.points, coords.baselineY, curve));
</script>

<g
	style="opacity: {hidden ? 0 : dimmed ? 0.2 : 1}; transition: opacity 180ms {EASE_OUT_CSS}"
>
	{#if area}
		<defs>
			<linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
				<stop offset="0%" stop-color={row.color} stop-opacity={fillOpacity} />
				<stop offset="100%" stop-color={row.color} stop-opacity={0} />
			</linearGradient>
		</defs>
		<path d={fillD} fill="url(#{gradientId})" />
	{/if}
	<path
		d={lineD}
		fill="none"
		stroke={row.color}
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</g>
