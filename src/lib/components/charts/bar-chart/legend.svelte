<script lang="ts" module>
	export interface BarChartLegendProps {
		/** Classes merged onto the legend element. */
		class?: string;
	}
</script>

<script lang="ts">
	import XYLegend from '../xy/legend.svelte';
	import { useBarChart } from './context.svelte';

	let { class: className }: BarChartLegendProps = $props();

	const ctx = useBarChart();
</script>

<!-- Toggle a series to hide it; its bars collapse and the axis rescales. -->
<XYLegend
	rows={ctx.rows}
	hidden={ctx.hidden}
	onToggle={ctx.toggle}
	onHover={ctx.setHovered}
	canHover={ctx.canHover}
	label={ctx.xy('series')}
	class={className}
/>
