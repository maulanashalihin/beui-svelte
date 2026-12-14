<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { compositionChartMessages, type CompositionChartMessages } from './composition-chart/messages';
	export type { CompositionSeries as CompositionChartSeries } from './composition-chart/model';

	export interface CompositionChartProps {
		/** Parts that stack to 100% in each period, each with a value per period. */
		series: readonly import('./composition-chart/model').CompositionSeries[];
		/** Unique labels in chronological order. */
		periods: readonly string[];
		/** Draw stacked bars or a stacked area. Default: "bar" */
		view?: 'bar' | 'area';
		/** The inspected period, for controlled use (`bind:period`). */
		period?: string;
		/** The initially inspected period when uncontrolled. Default: the last period */
		defaultPeriod?: string;
		/** Called with the period's label when a different period is inspected. */
		onPeriodChange?: (period: string) => void;
		/** Formats raw values in the legend and tooltip. */
		formatValue?: (value: number) => string;
		/** Accessible name for the chart. Default: "Composition over time" */
		label?: string;
		/** Override any built-in string. */
		labels?: Partial<import('./composition-chart/messages').CompositionChartMessages>;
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
	import {
		COMPOSITION_KEY,
		type CompositionContextValue
	} from './composition-chart/context.svelte';
	import CompositionChartLegend from './composition-chart/legend.svelte';
	import { compositionChartMessages } from './composition-chart/messages';
	import { buildComposition } from './composition-chart/model';
	import CompositionChartPlot from './composition-chart/plot.svelte';

	let {
		series,
		periods,
		view = 'bar',
		period: periodProp = $bindable(),
		defaultPeriod,
		onPeriodChange,
		formatValue,
		label: customLabel,
		labels,
		class: className,
		children
	}: CompositionChartProps = $props();

	const t = useMessages('compositionChart', compositionChartMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();
	const labelText = $derived(customLabel ?? t('label'));
	const fmt = (value: number) =>
		formatValue ? formatValue(value) : new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(value);

	const model = $derived(buildComposition(series, periods));

	let internalPeriod = $state<string | undefined>(untrack(() => defaultPeriod));
	let pinned = $state<string | null>(null);
	let hovered = $state<string | null>(null);
	let focused = $state<string | null>(null);
	let plotEl = $state<HTMLElement | null>(null);

	const selected = $derived(periodProp === undefined ? internalPeriod : periodProp);
	const foundIndex = $derived(model.columns.findIndex((column) => column.id === selected));
	const index = $derived(foundIndex >= 0 ? foundIndex : model.columns.length - 1);
	const column = $derived(model.columns[index]);

	const validSeries = (id: string | null) =>
		id !== null && model.rows.some((row) => row.id === id);
	const highlight = $derived(
		[hovered, focused, pinned].find((id) => validSeries(id) && id !== null) ?? null
	);

	function select(next: string) {
		if (periodProp === undefined) internalPeriod = next;
		else periodProp = next;
		if (next !== model.columns[index]?.id) onPeriodChange?.(next);
	}

	$effect(() => {
		if (internalPeriod !== undefined && !model.columns.some((column) => column.id === internalPeriod)) {
			internalPeriod = undefined;
		}
	});
	$effect(() => {
		if (pinned !== null && !validSeries(pinned)) pinned = null;
		if (hovered !== null && !validSeries(hovered)) hovered = null;
		if (focused !== null && !validSeries(focused)) focused = null;
	});

	const ctx: CompositionContextValue = {
		get rows() {
			return model.rows;
		},
		get columns() {
			return model.columns;
		},
		get index() {
			return index;
		},
		get column() {
			return column;
		},
		select,
		get view() {
			return view;
		},
		get label() {
			return labelText;
		},
		t,
		formatValue: (v) => fmt(v),
		get pinned() {
			return pinned;
		},
		setPinned: (id) => (pinned = id),
		get highlight() {
			return highlight;
		},
		setHovered: (id) => (hovered = id),
		setFocused: (id) => (focused = id),
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		},
		get plotEl() {
			return plotEl;
		},
		set plotEl(el) {
			plotEl = el;
		}
	};
	setContext(COMPOSITION_KEY, ctx);
</script>

<section aria-label={labelText} class={cn('@container w-full space-y-4', className)}>
	{#if children}
		{@render children()}
	{:else}
		<div class="grid gap-4">
			<CompositionChartPlot />
			<CompositionChartLegend />
		</div>
	{/if}
</section>
