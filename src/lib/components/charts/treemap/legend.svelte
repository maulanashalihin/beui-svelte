<script lang="ts" module>
	export interface TreemapLegendProps {
		/** Classes merged onto the legend list. */
		class?: string;
		/** Shows each item's formatted value after its label. Default: false */
		showValues?: boolean;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getTreemap } from './context.svelte';

	let { class: className, showValues = false }: TreemapLegendProps = $props();

	const ctx = getTreemap('TreemapLegend');
</script>

{#if ctx.nodes.length}
	<ul aria-label={ctx.t('legend')} class={cn('flex flex-wrap gap-x-5 gap-y-2 text-xs', className)}>
		{#each ctx.nodes as node (node.id)}
			<li class="inline-flex items-center gap-1.5">
				<span
					aria-hidden="true"
					class="size-1.5 shrink-0 rounded-full"
					style="background-color: {node.color}"
				></span>
				<span class="text-muted-foreground">{node.label}</span>
				{#if showValues}
					<span class="font-mono tabular-nums">{ctx.formatValue(node.value)}</span>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
