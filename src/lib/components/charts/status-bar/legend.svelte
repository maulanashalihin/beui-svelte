<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface StatusBarLegendProps extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		/** Shows how many entries have each status, after its name. Default: false */
		showCounts?: boolean;
		/** Classes merged onto the legend element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useStatusBar } from './context.svelte';

	let { class: className, showCounts = false, children, ...rest }: StatusBarLegendProps = $props();

	const ctx = useStatusBar();
</script>

<ul
	aria-label={ctx.t('legend')}
	{...rest}
	data-slot="status-bar-legend"
	class={cn(
		'flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground',
		className
	)}
>
	{#if children}
		{@render children()}
	{:else}
		{#each ctx.statuses as status (status.id)}
			<li class="flex items-center gap-1.5">
				<span
					aria-hidden="true"
					class="h-3 w-1.5 rounded-full"
					style="background-color: {status.color}"
				></span>
				<span>{status.label}</span>
				{#if showCounts}
					<span class="tabular-nums">
						({ctx.rows.filter((row) => row.status.id === status.id).length})
					</span>
				{/if}
			</li>
		{/each}
	{/if}
</ul>
