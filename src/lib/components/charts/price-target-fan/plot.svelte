<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface PriceTargetFanPlotProps {
		children?: Snippet;
		/** Classes merged onto the positioning container. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import PriceTargetFanSvg from './svg.svelte';
	import PriceTargetFanTooltip from './tooltip.svelte';

	let { children, class: className }: PriceTargetFanPlotProps = $props();
</script>

<div class={cn('relative', className)}>
	{#if children}
		{@render children()}
	{:else}
		<PriceTargetFanSvg />
		<PriceTargetFanTooltip />
	{/if}
</div>
