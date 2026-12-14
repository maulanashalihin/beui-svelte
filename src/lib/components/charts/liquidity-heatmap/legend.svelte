<script lang="ts" module>
	export interface LiquidityHeatmapLegendProps {
		/** Classes merged onto the legend row. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getLiquidityHeatmap } from './context.svelte';

	let { class: className }: LiquidityHeatmapLegendProps = $props();

	const ctx = getLiquidityHeatmap('LiquidityHeatmapLegend');
	const colors = ['#17233b', '#254f80', '#217c90', '#27af98', '#97d56b', '#f4df76'];
</script>

<div
	class={cn(
		'flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground',
		className
	)}
>
	<span>{ctx.t('legend', { unit: ctx.unit })}</span>
	<span class="flex items-center gap-2">
		<span>0</span>
		<span aria-hidden="true" class="flex gap-0.5">
			{#each colors as color (color)}
				<span class="h-2 w-5 rounded-[1px]" style="background-color: {color}"></span>
			{/each}
		</span>
		<span>{ctx.formatSize(ctx.ceiling)}+</span>
	</span>
</div>
