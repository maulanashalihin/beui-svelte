<script lang="ts" module>
	export interface FunnelChartSummaryProps {
		/** Classes merged onto the summary bar. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getFunnelChart } from './context.svelte';

	let { class: className }: FunnelChartSummaryProps = $props();

	const ctx = getFunnelChart('FunnelChartSummary');
	const percentage = (value: number | null) => (value === null ? '–' : `${value.toFixed(1)}%`);
</script>

{#if ctx.rows.length}
	<div
		class={cn(
			'flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs',
			className
		)}
	>
		<span class="text-muted-foreground">
			{ctx.t('range', {
				first: ctx.formatValue(ctx.first),
				last: ctx.formatValue(ctx.last),
				unit: ctx.unit
			})}
		</span>
		<span class="flex items-center gap-2">
			<span class="text-muted-foreground">{ctx.t('overall')}</span>
			<span class="font-mono font-medium tabular-nums">{percentage(ctx.conversion)}</span>
		</span>
	</div>
{/if}
