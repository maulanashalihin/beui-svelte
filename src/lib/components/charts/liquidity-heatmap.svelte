<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { liquidityHeatmapMessages, type LiquidityHeatmapMessages } from './liquidity-heatmap/messages';
	export type { LiquiditySnapshot } from './liquidity-heatmap/model';

	export interface LiquidityHeatmapProps {
		/** Time-ordered snapshots; use consistent price buckets and stable IDs. */
		snapshots: readonly import('./liquidity-heatmap/model').LiquiditySnapshot[];
		/** Fixed intensity ceiling keeps colors comparable across live updates. */
		maxSize?: number;
		/** Size unit shown in cell labels and the legend. Default: "units" */
		unit?: string;
		/** Accessible name for the chart section. Default: "Liquidity heatmap" */
		label?: string;
		/** Formats price levels on the axis and in cell labels. Defaults to up to 2 decimals. */
		formatPrice?: (price: number) => string;
		/** Formats resting size in cell labels. Defaults to compact notation, e.g. 1.2K. */
		formatSize?: (size: number) => string;
		/** Override any built-in string. */
		labels?: Partial<import('./liquidity-heatmap/messages').LiquidityHeatmapMessages>;
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import { LIQUIDITY_KEY, type LiquidityContextValue } from './liquidity-heatmap/context.svelte';
	import LiquidityHeatmapLegend from './liquidity-heatmap/legend.svelte';
	import { liquidityHeatmapMessages } from './liquidity-heatmap/messages';
	import { buildLiquidityHeatmap } from './liquidity-heatmap/model';
	import LiquidityHeatmapPlot from './liquidity-heatmap/plot.svelte';

	const formatPriceDefault = (value: number) =>
		value.toLocaleString('en-US', { maximumFractionDigits: 2 });
	const formatSizeDefault = (value: number) =>
		value.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });

	let {
		snapshots,
		maxSize,
		unit: unitProp,
		label,
		formatPrice: priceFormatter,
		formatSize: sizeFormatter,
		labels,
		children,
		class: className
	}: LiquidityHeatmapProps = $props();

	const t = useMessages('liquidityHeatmap', liquidityHeatmapMessages, () => labels);
	const model = $derived(buildLiquidityHeatmap(snapshots));
	const ceiling = $derived(
		maxSize !== undefined && Number.isFinite(maxSize) && maxSize > 0 ? maxSize : model.maximum
	);

	const ctx: LiquidityContextValue = {
		get columns() {
			return model.columns;
		},
		get prices() {
			return model.prices;
		},
		get maximum() {
			return model.maximum;
		},
		get ceiling() {
			return ceiling;
		},
		get unit() {
			return unitProp ?? t('unit');
		},
		formatPrice: (v) => (priceFormatter ? priceFormatter(v) : formatPriceDefault(v)),
		formatSize: (v) => (sizeFormatter ? sizeFormatter(v) : formatSizeDefault(v)),
		t
	};
	setContext(LIQUIDITY_KEY, ctx);
</script>

<section aria-label={label ?? t('label')} class={cn('w-full space-y-4', className)}>
	{#if children}
		{@render children()}
	{:else}
		<LiquidityHeatmapPlot />
		<LiquidityHeatmapLegend />
	{/if}
</section>
