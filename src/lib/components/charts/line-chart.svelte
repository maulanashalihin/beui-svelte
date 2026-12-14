<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { lineChartMessages as lineDefaults } from './line-chart/context.svelte';
	import type { LineChartMessages } from './line-chart/context.svelte';
	import { xyChartMessages as xyDefaults } from './xy/messages';
	import type { XYChartMessages } from './xy/messages';
	import type { XYSeries } from './xy/model';
	import type { XYCurve } from './xy/path';

	export { lineDefaults as lineChartMessages };
	export { xyDefaults as xyChartMessages };
	export type { LineChartMessages, XYChartMessages, XYCurve };
	export type { LineChartLegendProps } from './line-chart/legend.svelte';
	export type { LineChartPlotProps } from './line-chart/plot.svelte';
	export type {
		LineChartTooltipData,
		LineChartTooltipProps
	} from './line-chart/tooltip.svelte';
	export type { XYSeries as LineChartSeries } from './xy/model';

	const lineNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const lineCompact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

	export interface LineChartProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Lines to draw, each with an id, name, color and values. */
		series: readonly XYSeries[];
		/** Unique x-axis labels in display order. Values align with them by index. */
		categories: readonly string[];
		/** `area` fills each line down to zero with a fading gradient. */
		variant?: 'line' | 'area';
		/** How points are joined. Default: "monotone" */
		curve?: XYCurve;
		/** Fixed value-axis bounds. Defaults to rounded bounds around the visible series. */
		domain?: readonly [number, number];
		/** Inspected category, by label (`bind:activeId` supported). */
		activeId?: string | null;
		/** The initially inspected category when uncontrolled. */
		defaultActiveId?: string | null;
		/** Called with the category label, or `null`, when the inspected category changes. */
		onActiveChange?: (id: string | null) => void;
		/** Series ids hidden through the legend (`bind:hiddenSeries` supported). */
		hiddenSeries?: readonly string[];
		/** Series ids hidden at first when uncontrolled. Default: [] */
		defaultHiddenSeries?: readonly string[];
		/** Called with the hidden series ids when the legend toggles a series. */
		onHiddenSeriesChange?: (ids: readonly string[]) => void;
		/** Formats values in the tooltip and inspector. Defaults to up to 2 decimals. */
		formatValue?: (value: number) => string;
		/** Axis tick labels. Defaults to compact notation (1.2K). */
		formatTick?: (value: number) => string;
		/** Accessible name for the chart. Default: "Line chart" */
		label?: string;
		/**
		 * `loading` hides the lines behind a pulsing placeholder until your data
		 * arrives; switching to `ready` hands off to the draw-in. Keep one chart
		 * mounted across both states.
		 */
		status?: 'ready' | 'loading';
		/** Shown over the placeholder while loading. An empty string hides it. */
		loadingLabel?: string;
		/** Override any built-in string, including the shared `xyChart` ones. */
		labels?: Partial<LineChartMessages & XYChartMessages>;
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
	import { LINE_CHART_KEY } from './line-chart/context.svelte';
	import LineChartLegend from './line-chart/legend.svelte';
	import LineChartPlot from './line-chart/plot.svelte';
	import LineChartTooltip from './line-chart/tooltip.svelte';

	let {
		series,
		categories,
		variant = 'line',
		curve = 'monotone',
		domain: fixedDomain,
		activeId: activeProp = $bindable(),
		defaultActiveId,
		onActiveChange,
		hiddenSeries: hiddenProp = $bindable(),
		defaultHiddenSeries,
		onHiddenSeriesChange,
		formatValue = (value: number) => lineNumber.format(value),
		formatTick = (value: number) => lineCompact.format(value),
		label,
		status = 'ready',
		loadingLabel,
		labels,
		children,
		class: className,
		...rest
	}: LineChartProps = $props();

	const t = useMessages('lineChart', lineDefaults, () => labels);
	const xy = useMessages('xyChart', xyDefaults, () => labels);
	const reduceHook = useReducedMotion();
	const canHoverHook = useHoverCapable();

	const data = $derived(normalizeXY(series, categories));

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

	const domain = $derived(
		niceDomain(visibleRows.flatMap((row) => row.values.filter((value): value is number => value !== null)), {
			includeZero: variant === 'area',
			fixed: fixedDomain
		})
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

	let overlayEl = $state<HTMLElement | null>(null);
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
			get variant() {
				return variant;
			},
			get curve() {
				return curve;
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
			get status() {
				return status;
			},
			get loading() {
				return status === 'loading';
			},
			get loadingLabel() {
				return loadingLabel ?? t('loading');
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
			get overlayEl() {
				return overlayEl;
			},
			setOverlayEl: (el: HTMLElement | null) => {
				overlayEl = el;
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
	setContext(LINE_CHART_KEY, ctx);
</script>

<!-- Compose Plot, Tooltip and Legend, or omit children for the complete chart. -->
<section
	aria-label={ctx.label}
	aria-busy={ctx.loading || undefined}
	{...rest}
	data-slot="line-chart"
	class={cn('w-full min-w-0 space-y-3', className)}
>
	{#if children}
		{@render children()}
	{:else}
		<LineChartPlot />
		<LineChartTooltip />
		{#if ctx.rows.length > 1}
			<LineChartLegend />
		{/if}
	{/if}
	<!-- Placeholder or stale values are not data yet. -->
	{#if !ctx.loading}
		<XYDataTable
			label={ctx.label}
			rows={ctx.rows}
			categories={ctx.categories}
			formatValue={ctx.formatValue}
			t={ctx.xy}
		/>
	{/if}
</section>
