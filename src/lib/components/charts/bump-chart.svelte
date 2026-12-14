<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { bumpChartMessages, type BumpChartMessages } from './bump-chart/messages';
	export type BumpChartSeries = import('./bump-chart/model').BumpSeries;

	export interface BumpChartProps {
		/** Lines to draw, each with one rank per period. Duplicate ids are dropped. */
		series: readonly import('./bump-chart/model').BumpSeries[];
		/** Unique period labels, in chronological order. */
		periods: readonly string[];
		/** Pinned series ID. Null clears the selection (`bind:active`). */
		active?: string | null;
		/** The initial pinned series id when uncontrolled. Default: null */
		defaultActive?: string | null;
		/** Called with the series id, or null, when the pinned series changes. */
		onActiveChange?: (id: string | null) => void;
		/** Accessible name for the chart. Default: "Rankings over time" */
		label?: string;
		/** Override any built-in string. */
		labels?: Partial<import('./bump-chart/messages').BumpChartMessages>;
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { BUMP_KEY, type BumpContextValue } from './bump-chart/context.svelte';
	import BumpChartLegend from './bump-chart/legend.svelte';
	import { bumpChartMessages } from './bump-chart/messages';
	import { buildBumpChart } from './bump-chart/model';
	import BumpChartPlot from './bump-chart/plot.svelte';

	let {
		series,
		periods,
		active: activeProp = $bindable(),
		defaultActive = null,
		onActiveChange,
		label,
		labels,
		children,
		class: className
	}: BumpChartProps = $props();

	const t = useMessages('bumpChart', bumpChartMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	const model = $derived(buildBumpChart(series, periods.length));
	let internalSelected = $state<string | null>(untrack(() => defaultActive));
	let hovered = $state<string | null>(null);
	let focused = $state<string | null>(null);

	const selected = $derived(activeProp === undefined ? internalSelected : activeProp);
	const valid = (id: string | null) => id != null && model.rows.some((row) => row.id === id);
	const pinned = $derived(valid(selected) ? selected : null);
	const highlighted = $derived(valid(hovered) ? hovered : valid(focused) ? focused : pinned);

	function select(id: string | null) {
		if (activeProp === undefined) internalSelected = id;
		else activeProp = id;
		onActiveChange?.(id);
	}

	$effect(() => {
		if (activeProp === undefined && selected !== null && !valid(selected)) internalSelected = null;
		if (hovered !== null && !valid(hovered)) hovered = null;
		if (focused !== null && !valid(focused)) focused = null;
	});

	const ctx: BumpContextValue = {
		get rows() {
			return model.rows;
		},
		get ranks() {
			return model.ranks;
		},
		get maxRank() {
			return model.maxRank;
		},
		get height() {
			return model.height;
		},
		get x() {
			return model.x;
		},
		get y() {
			return model.y;
		},
		get periods() {
			return periods;
		},
		get label() {
			return label ?? t('label');
		},
		t,
		get pinned() {
			return pinned;
		},
		get highlighted() {
			return highlighted;
		},
		select,
		setHovered: (id) => (hovered = id),
		setFocused: (id) => (focused = id),
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		}
	};
	setContext(BUMP_KEY, ctx);
</script>

<section aria-label={label ?? t('label')} class={cn('w-full space-y-5', className)}>
	{#if children}
		{@render children()}
	{:else}
		<BumpChartPlot />
		<BumpChartLegend />
	{/if}
</section>
