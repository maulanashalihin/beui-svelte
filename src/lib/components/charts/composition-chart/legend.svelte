<script lang="ts" module>
	export interface CompositionChartLegendProps {
		/** Classes merged onto the legend grid. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getCompositionChart } from './context.svelte';

	let { class: className }: CompositionChartLegendProps = $props();

	const ctx = getCompositionChart('CompositionChartLegend');
</script>

{#if ctx.column}
	<div
		class={cn(
			'grid min-w-0 grid-cols-2 gap-x-4 gap-y-1 @min-[480px]:grid-cols-3 @min-[900px]:grid-cols-6',
			className
		)}
	>
		{#each ctx.column.segments as row (row.id)}
			<button
				type="button"
				aria-label={ctx.t('highlight', { name: row.name })}
				aria-pressed={ctx.pinned === row.id}
				onclick={() => ctx.setPinned(ctx.pinned === row.id ? null : row.id)}
				onpointerenter={() => {
					if (ctx.canHover) ctx.setHovered(row.id);
				}}
				onpointerleave={() => ctx.setHovered(null)}
				onfocus={() => ctx.setFocused(row.id)}
				onblur={() => ctx.setFocused(null)}
				onkeydown={(event) => {
					if (event.key === 'Escape') {
						ctx.setPinned(null);
						ctx.setHovered(null);
						ctx.setFocused(null);
					}
				}}
				class={cn(
					'flex min-h-12 min-w-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
					ctx.pinned === row.id && 'bg-muted/60',
					ctx.highlight && ctx.highlight !== row.id && 'opacity-40'
				)}
			>
				<span
					aria-hidden="true"
					class="h-6 w-1 shrink-0 rounded-full"
					style="background-color: {row.color}"
				></span>
				<span class="grid min-w-0 gap-0.5">
					<span class="truncate text-muted-foreground">{row.name}</span>
					<span
						title={row.value === null ? ctx.t('missingValue') : ctx.formatValue(row.value)}
						class="shrink-0 font-mono tabular-nums"
					>
						{ctx.column.valid ? `${row.share.toFixed(1)}%` : '–'}
					</span>
				</span>
			</button>
		{/each}
	</div>
{/if}
