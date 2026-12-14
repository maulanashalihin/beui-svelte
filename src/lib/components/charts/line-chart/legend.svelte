<script lang="ts" module>
	export interface LineChartLegendProps {
		/** Classes merged onto the legend element. */
		class?: string;
	}
</script>

<script lang="ts">
	import XYLegend from '../xy/legend.svelte';
	import { useLineChart } from './context.svelte';

	let { class: className }: LineChartLegendProps = $props();

	const ctx = useLineChart();
</script>

<!-- Toggle a series to hide it; the axis rescales to what is left. -->
<XYLegend
	rows={ctx.rows}
	hidden={ctx.hidden}
	onToggle={ctx.toggle}
	onHover={ctx.setHovered}
	canHover={ctx.canHover}
	label={ctx.xy('series')}
	class={className}
/>
