<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { donutChartMessages as donutDefaults } from './donut-chart/context.svelte';
	import type { DonutChartMessages } from './donut-chart/context.svelte';
	import type { DonutSegment } from './donut-chart/model';

	export { donutDefaults as donutChartMessages };
	export type { DonutChartMessages };
	export type { DonutSegment };
	export type { PlacedSegment as DonutPlacedSegment } from './donut-chart/model';
	export type { DonutChartCenterProps } from './donut-chart/center.svelte';
	export type { DonutChartLegendProps } from './donut-chart/legend.svelte';
	export type { DonutChartPlotProps } from './donut-chart/plot.svelte';

	const donutFormat = (value: number) => value.toLocaleString('en-US');

	export interface DonutChartProps {
		/** Slices of the ring, each with an id, name, color and value. */
		segments: readonly DonutSegment[];
		/** Ring thickness in viewBox units; the chart is 200 wide. Default: 22 */
		thickness?: number;
		/** Degrees of empty space between neighbouring segments. Default: 3 */
		gap?: number;
		/** Focused segment, shared by the ring, center, and legend. Controlled (`bind:activeId` supported). */
		activeId?: string | null;
		/** The initially focused segment id when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the segment id, or null, when the focused segment changes. */
		onActiveChange?: (id: string | null) => void;
		/** Called when a legend item is clicked. */
		onSelect?: (id: string) => void;
		/** Marks a legend item as pressed. */
		selectedId?: string | null;
		/** Formats values in the center and legend. Default: en-US number format. */
		formatValue?: (value: number) => string;
		/** Accessible name for the chart. */
		label?: string;
		/** Override any built-in string. */
		labels?: Partial<DonutChartMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import DonutChartCenter from './donut-chart/center.svelte';
	import { DONUT_CHART_KEY } from './donut-chart/context.svelte';
	import DonutChartLegend from './donut-chart/legend.svelte';
	import { buildDonut } from './donut-chart/model';
	import DonutChartPlot from './donut-chart/plot.svelte';

	let {
		segments,
		thickness = 22,
		gap = 3,
		activeId: activeProp = $bindable(),
		defaultActiveId,
		onActiveChange,
		onSelect,
		selectedId = null,
		formatValue = donutFormat,
		label,
		labels,
		class: className,
		children
	}: DonutChartProps = $props();

	const t = useMessages('donutChart', donutDefaults, () => labels);
	const reduceHook = useReducedMotion();
	const canHoverHook = useHoverCapable();

	const radius = $derived(100 - thickness / 2 - 8);
	const built = $derived(buildDonut(segments, { radius, thickness, gap }));

	let internalActive = $state<string | null>(untrack(() => defaultActiveId ?? null));
	const rawActive = $derived(activeProp === undefined ? internalActive : activeProp);
	// Resolve during render by id; a segment that left the data clears focus.
	const active = $derived(
		rawActive !== null && built.placed.some((segment) => segment.id === rawActive)
			? rawActive
			: null
	);
	function setActive(id: string | null) {
		if (activeProp === undefined) internalActive = id;
		else activeProp = id;
		onActiveChange?.(id);
	}

	const ctx = $state(
		untrack(() => ({
			get placed() {
				return built.placed;
			},
			get total() {
				return built.total;
			},
			get radius() {
				return radius;
			},
			get thickness() {
				return thickness;
			},
			get active() {
				return active;
			},
			setActive,
			get onSelect() {
				return onSelect;
			},
			get selectedId() {
				return selectedId;
			},
			get formatValue() {
				return formatValue;
			},
			get label() {
				return label ?? t('label');
			},
			t,
			get reduce() {
				return reduceHook.current;
			},
			get canHover() {
				return canHoverHook.current;
			}
		}))
	);
	setContext(DONUT_CHART_KEY, ctx);
</script>

<!--
	A ring of rounded segments with a linked center readout and legend.
-->
<div class={cn('w-full', className)}>
	{#if children}
		{@render children()}
	{:else}
		<div class="grid items-center gap-6 sm:grid-cols-[minmax(0,16rem)_1fr]">
			<DonutChartPlot>
				<DonutChartCenter />
			</DonutChartPlot>
			<DonutChartLegend />
		</div>
	{/if}
</div>
