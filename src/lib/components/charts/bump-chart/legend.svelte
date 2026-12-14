<script lang="ts" module>
	export interface BumpChartLegendProps {
		/** Classes merged onto the legend grid. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getBumpChart } from './context.svelte';

	let { class: className }: BumpChartLegendProps = $props();

	const ctx = getBumpChart('BumpChartLegend');
</script>

<div class={cn('grid grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-3', className)}>
	{#each ctx.rows as row (row.id)}
		{@const first = row.ranks[0]}
		{@const last = row.ranks.at(-1)}
		{@const gain = first != null && last != null ? first - last : null}
		<button
			type="button"
			aria-label={ctx.t('highlight', { name: row.name })}
			aria-pressed={ctx.pinned === row.id}
			onclick={() => ctx.select(ctx.pinned === row.id ? null : row.id)}
			onpointerenter={() => {
				if (ctx.canHover) ctx.setHovered(row.id);
			}}
			onpointerleave={() => ctx.setHovered(null)}
			onfocus={() => ctx.setFocused(row.id)}
			onblur={() => ctx.setFocused(null)}
			onkeydown={(event) => {
				if (event.key === 'Escape') {
					ctx.select(null);
					ctx.setFocused(null);
					ctx.setHovered(null);
				}
			}}
			class={cn(
				'flex min-w-0 items-center gap-2 rounded-full px-3 py-2.5 text-xs text-foreground transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
				ctx.highlighted && ctx.highlighted !== row.id && 'opacity-35',
				ctx.pinned === row.id && 'bg-muted/60'
			)}
		>
			<span
				aria-hidden="true"
				class="size-2 shrink-0 rounded-full"
				style="background-color: {row.color}"
			></span>
			<span class="truncate">{row.name}</span>
			<span class="ml-auto font-mono tabular-nums">
				{last == null ? '–' : `#${last}`}
			</span>
			<span
				class="min-w-5 text-right font-mono text-[11px] tabular-nums text-muted-foreground"
				title={gain == null
					? ctx.t('changeUnavailable')
					: gain === 0
						? ctx.t('unchanged')
						: Math.abs(gain) === 1
							? ctx.t(gain > 0 ? 'upOne' : 'downOne')
							: ctx.t(gain > 0 ? 'up' : 'down', { count: Math.abs(gain) })}
			>
				{gain == null || gain === 0 ? '–' : `${gain > 0 ? '↑' : '↓'}${Math.abs(gain)}`}
			</span>
		</button>
	{/each}
</div>
