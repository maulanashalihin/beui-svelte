<script lang="ts" module>
	export interface BumpChartPlotProps {
		/** Classes merged onto the scroll region. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getBumpChart } from './context.svelte';
	import { PLOT } from './model';
	import BumpChartPoint from './point.svelte';
	import BumpChartSeriesPath from './series.svelte';
	import { pointKey, useBumpGeometry } from './use-geometry.svelte';

	let { class: className }: BumpChartPlotProps = $props();

	const ctx = getBumpChart('BumpChartPlot');
	const positions = useBumpGeometry(
		() =>
			ctx.rows.flatMap((row) =>
				row.ranks.flatMap((rank, index) =>
					rank == null ? [] : [{ key: pointKey(row.id, ctx.periods[index]), x: ctx.x(index), y: ctx.y(rank) }]
				)
			),
		() => ctx.reduce
	);

	const width = $derived(Math.max(PLOT.width, ctx.periods.length * 64));
</script>

{#if !ctx.periods.length || !ctx.ranks.length}
	<div class={cn('py-16 text-center text-sm text-muted-foreground', className)}>
		{ctx.t('empty')}
	</div>
{:else}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<section
		aria-label={ctx.t('plot', { label: ctx.label })}
		tabindex={0}
		class={cn(
			'overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-ring',
			className
		)}
	>
		<div class="relative" style="min-width: {width}px;">
			<svg
				role="img"
				aria-label={ctx.label}
				viewBox="0 0 {PLOT.width} {ctx.height}"
				class="block w-full overflow-visible"
			>
				<title>{ctx.label}</title>
				<desc>{ctx.t('description')}</desc>
				{#each ctx.ranks as rank (rank)}
					<line
						x1={PLOT.left}
						x2={PLOT.width - PLOT.right}
						y1={ctx.y(rank)}
						y2={ctx.y(rank)}
						class="stroke-border"
						stroke-dasharray="2 5"
					/>
				{/each}
				{#each ctx.periods as period, index (period)}
					<text
						x={ctx.x(index)}
						y={ctx.height - 8}
						text-anchor="middle"
						class="fill-muted-foreground font-mono text-[11px]"
					>
						{period}
					</text>
				{/each}
				{#each ctx.rows as row, index (row.id)}
					<BumpChartSeriesPath
						{row}
						{index}
						positions={ctx.periods.map((period) => positions.get(pointKey(row.id, period)) ?? null)}
					/>
				{/each}
			</svg>
			<div class="pointer-events-none absolute inset-0 overflow-clip">
				{#each ctx.rows as row, seriesIndex (row.id)}
					{#each row.ranks as rank, pointIndex (ctx.periods[pointIndex])}
						{#if rank != null}
							<BumpChartPoint
								seriesId={row.id}
								period={ctx.periods[pointIndex]}
								{seriesIndex}
								position={positions.get(pointKey(row.id, ctx.periods[pointIndex]))}
							/>
						{/if}
					{/each}
				{/each}
			</div>
		</div>
		<table class="sr-only">
			<caption>{ctx.t('caption', { label: ctx.label })}</caption>
			<thead>
				<tr>
					<th scope="col">{ctx.t('series')}</th>
					{#each ctx.periods as period (period)}
						<th scope="col">{period}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each ctx.rows as row (row.id)}
					<tr>
						<th scope="row">{row.name}</th>
						{#each row.ranks as rank, index (ctx.periods[index])}
							<td>{rank ?? ctx.t('noData')}</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}
