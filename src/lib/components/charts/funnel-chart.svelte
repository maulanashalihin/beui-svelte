<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { funnelChartMessages, type FunnelChartMessages } from './funnel-chart/messages';
	export type { FunnelStage } from './funnel-chart/model';

	export interface FunnelChartProps {
		/** Ordered stages with finite, nonnegative counts; duplicate IDs are omitted. */
		stages: readonly import('./funnel-chart/model').FunnelStage[];
		/** Narrow from top to bottom, or from left to right. Default: "vertical" */
		direction?: 'vertical' | 'horizontal';
		/** Noun after each count, e.g. "users". Default: "people" */
		unit?: string;
		/** Accessible name for the chart. Default: "Conversion funnel" */
		label?: string;
		/** Formats each stage's count. */
		formatValue?: (value: number) => string;
		/** Override any built-in string. */
		labels?: Partial<import('./funnel-chart/messages').FunnelChartMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import { FUNNEL_KEY, type FunnelContextValue } from './funnel-chart/context.svelte';
	import { funnelChartMessages } from './funnel-chart/messages';
	import { buildFunnel } from './funnel-chart/model';
	import FunnelChartPlot from './funnel-chart/plot.svelte';
	import FunnelChartSummary from './funnel-chart/summary.svelte';

	let {
		stages,
		direction = 'vertical',
		unit: unitProp,
		label,
		formatValue,
		labels,
		class: className,
		children
	}: FunnelChartProps = $props();

	const t = useMessages('funnelChart', funnelChartMessages, () => labels);
	const model = $derived(buildFunnel(stages));
	const fmt = (value: number) =>
		formatValue
			? formatValue(value)
			: value.toLocaleString('en-US', { maximumFractionDigits: 2 });

	const ctx: FunnelContextValue = {
		get rows() {
			return model.rows;
		},
		get first() {
			return model.first;
		},
		get last() {
			return model.last;
		},
		get conversion() {
			return model.conversion;
		},
		get direction() {
			return direction;
		},
		get unit() {
			return unitProp ?? t('unit');
		},
		formatValue: (v) => fmt(v),
		t
	};
	setContext(FUNNEL_KEY, ctx);
</script>

<section aria-label={label ?? t('label')} class={cn('w-full space-y-6', className)}>
	{#if children}
		{@render children()}
	{:else}
		<FunnelChartPlot />
		<FunnelChartSummary />
	{/if}
</section>
