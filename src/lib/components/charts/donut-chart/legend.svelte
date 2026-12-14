<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { PlacedSegment } from './model';

	export type { PlacedSegment };

	export interface DonutChartLegendProps {
		/** Extra line under each name, such as terms or a note. */
		renderDetail?: Snippet<[PlacedSegment]>;
		/** Trailing value. Defaults to the share and formatted value. */
		renderValue?: Snippet<[PlacedSegment]>;
		/** Classes merged onto the legend element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDonutChart } from './context.svelte';
	import LegendRow from './legend-row.svelte';

	let { renderDetail, renderValue, class: className }: DonutChartLegendProps = $props();

	const ctx = useDonutChart();
</script>

<!--
	Legend rows share focus with the ring: hovering or focusing a row pops its
	segment, and arrow keys move between rows. Each row carries a share bar.
-->
<ul class={cn('space-y-1', className)}>
	{#each ctx.placed as segment, index (segment.id)}
		<LegendRow
			{segment}
			{index}
			count={ctx.placed.length}
			focused={ctx.active === segment.id}
			hasSelect={ctx.onSelect !== undefined}
			selected={ctx.selectedId === segment.id}
			reduce={ctx.reduce}
			canHover={ctx.canHover}
			setActive={ctx.setActive}
			onSelect={ctx.onSelect}
			formatValue={ctx.formatValue}
			{renderDetail}
			{renderValue}
		/>
	{/each}
</ul>
