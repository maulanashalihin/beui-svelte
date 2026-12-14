<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { barChartMessages as barDefaults } from './bar-chart/context.svelte';
	import type { BarChartMessages } from './bar-chart/context.svelte';
	import type { XYSeries } from './xy/model';
	import { xyChartMessages as xyDefaults } from './xy/messages';
	import type { XYChartMessages } from './xy/messages';

	export { barDefaults as barChartMessages };
	export { xyDefaults as xyChartMessages };
	export type { BarChartMessages, XYChartMessages };
	export type { BarChartLegendProps } from './bar-chart/legend.svelte';
	export type { BarChartPlotProps } from './bar-chart/plot.svelte';
	export type { BarChartTooltipData, BarChartTooltipProps } from './bar-chart/tooltip.svelte';
	export type { XYSeries as BarChartSeries } from './xy/model';

	const barNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const barCompact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

	export interface BarChartProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Nonnegative values aligned with categories. Missing or negative values leave a gap. */
		series: readonly XYSeries[];
		/** Unique category labels in display order. */
		categories: readonly string[];
		/** Place series bars side by side or stack them per category. Default: "grouped" */
		layout?: 'grouped' | 'stacked';
		/** Draw bars upward from the bottom or rightward from the left. Default: "vertical" */
		orientation?: 'vertical' | 'horizontal';
		/** Order categories by their visible total. Bars glide to their new place when it changes. */
		sort?: 'none' | 'ascending' | 'descending';
		/** Fixed top of the value axis. Defaults to a rounded value above the tallest bar. */
		max?: number;
		/** Inspected category, by label (`bind:activeId` supported). */
		activeId?: string | null;
		/** The initially inspected category label when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the category label, or null, when the inspected category changes. */
		onActiveChange?: (id: string | null) => void;
		/** Series ids hidden through the legend (`bind:hiddenSeries` supported). */
		hiddenSeries?: readonly string[];
		/** Series ids hidden at first when uncontrolled. Default: [] */
		defaultHiddenSeries?: readonly string[];
		/** Called with the hidden series ids when a legend entry is toggled. */
		onHiddenSeriesChange?: (ids: readonly string[]) => void;
		/** Formats values in the tooltip and data table. Default: up to 2 decimals. */
		formatValue?: (value: number) => string;
		/** Axis tick labels. Defaults to compact notation (1.2K). */
		formatTick?: (value: number) => string;
		/** Accessible name for the chart. Default: "Bar chart" */
		label?: string;
		/** Override any built-in string, including the shared `xyChart` ones. */
		labels?: Partial<BarChartMessages & XYChartMessages>;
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
	import XYDataTable from './xy/data-table.svelte';
	import { normalizeXY } from './xy/model';
	import { niceDomain } from './xy/scale';
	import { useInspection } from './xy/use-inspection.svelte';
	import { BAR_CHART_KEY } from './bar-chart/context.svelte';
	import BarChartLegend from './bar-chart/legend.svelte';
	import BarChartPlot from './bar-chart/plot.svelte';
	import BarChartTooltip from './bar-chart/tooltip.svelte';

	let {
		series,
		categories,
		layout = 'grouped',
		orientation = 'vertical',
		sort = 'none',
		max,
		activeId: activeProp = $bindable(),
		defaultActiveId,
		onActiveChange,
		hiddenSeries: hiddenProp = $bindable(),
		defaultHiddenSeries,
		onHiddenSeriesChange,
		formatValue = (value: number) => barNumber.format(value),
		formatTick = (value: number) => barCompact.format(value),
		label,
		labels,
		children,
		class: className,
		...rest
	}: BarChartProps = $props();

	const t = useMessages('barChart', barDefaults, () => labels);
	const xy = useMessages('xyChart', xyDefaults, () => labels);
	const reduceHook = useReducedMotion();
	const canHoverHook = useHoverCapable();

	const data = $derived(normalizeXY(series, categories, { nonnegative: true }));

	const NONE: readonly string[] = [];
	let internalHidden = $state<readonly string[]>(untrack(() => defaultHiddenSeries ?? NONE));
	const hidden = $derived(hiddenProp === undefined ? internalHidden : hiddenProp);
	function setHidden(next: readonly string[]) {
		if (hiddenProp === undefined) internalHidden = next;
		else hiddenProp = next;
		onHiddenSeriesChange?.(next);
	}
	function toggle(id: string) {
		setHidden(hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id]);
	}

	const visibleRows = $derived(data.rows.filter((row) => !hidden.includes(row.id)));
	let hovered = $state<string | null>(null);
	const highlight = $derived(visibleRows.some((row) => row.id === hovered) ? hovered : null);

	const totals = $derived(
		data.categories.map((_, i) =>
			visibleRows.reduce((sum, row) => sum + (row.values[i] ?? 0), 0)
		)
	);
	// Visual order. Ties keep their given order so equal bars never swap places.
	const order = $derived.by(() => {
		const next = data.categories.map((_, i) => i);
		if (sort !== 'none')
			next.sort((a, b) => (sort === 'ascending' ? totals[a] - totals[b] : totals[b] - totals[a]) || a - b);
		return next;
	});
	const domain = $derived(
		niceDomain(
			layout === 'stacked'
				? totals
				: visibleRows.flatMap((row) => row.values.filter((value): value is number => value !== null)),
			{ includeZero: true, fixed: max !== undefined && max > 0 ? [0, max] : undefined }
		)
	);

	function handleActiveChange(id: string | null) {
		if (activeProp !== undefined) activeProp = id;
		onActiveChange?.(id);
	}
	const inspection = useInspection({
		ids: () => data.categories,
		activeId: () => activeProp,
		defaultActiveId: untrack(() => defaultActiveId ?? null),
		onActiveChange: handleActiveChange
	});

	let plotEl = $state<HTMLElement | null>(null);
	let geometry = $state({ width: 0, height: 0 });

	const ctx = $state(
		untrack(() => ({
			get rows() {
				return data.rows;
			},
			get categories() {
				return data.categories;
			},
			get visibleRows() {
				return visibleRows;
			},
			get totals() {
				return totals;
			},
			get order() {
				return order;
			},
			get hidden() {
				return hidden;
			},
			toggle,
			get highlight() {
				return highlight;
			},
			setHovered: (id: string | null) => {
				hovered = id;
			},
			get domain() {
				return domain;
			},
			get layout() {
				return layout;
			},
			get orientation() {
				return orientation;
			},
			get formatValue() {
				return formatValue;
			},
			get formatTick() {
				return formatTick;
			},
			get label() {
				return label ?? t('label');
			},
			get activeId() {
				return inspection.activeId;
			},
			get activeIndex() {
				return inspection.activeIndex;
			},
			setActive: inspection.setActive,
			get open() {
				return inspection.open;
			},
			setOpen: inspection.setOpen,
			get touching() {
				return inspection.touching;
			},
			setTouching: inspection.setTouching,
			get plotEl() {
				return plotEl;
			},
			setPlotEl: (el: HTMLElement | null) => {
				plotEl = el;
			},
			get geometry() {
				return geometry;
			},
			setGeometry: (next: { width: number; height: number }) => {
				if (geometry.width !== next.width || geometry.height !== next.height) geometry = next;
			},
			tooltipId: inspection.tooltipId,
			get reduce() {
				return reduceHook.current;
			},
			get canHover() {
				return canHoverHook.current;
			},
			t,
			xy
		}))
	);
	setContext(BAR_CHART_KEY, ctx);
</script>

<!-- Compose Plot, Tooltip, and Legend, or omit children for the complete chart. -->
<section
	aria-label={ctx.label}
	{...rest}
	data-slot="bar-chart"
	class={cn('w-full min-w-0 space-y-3', className)}
>
	{#if children}
		{@render children()}
	{:else}
		<BarChartPlot />
		<BarChartTooltip />
		{#if ctx.rows.length > 1}
			<BarChartLegend />
		{/if}
	{/if}
	<XYDataTable
		label={ctx.label}
		rows={ctx.rows}
		categories={ctx.categories}
		formatValue={ctx.formatValue}
		t={ctx.xy}
	/>
</section>
