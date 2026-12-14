<script lang="ts" module>
	export interface CompositionTooltipContentProps {
		/** Classes merged onto the tooltip content. */
		class?: string;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import { cn } from '../../../utils';
	import { getCompositionChart } from './context.svelte';

	let { class: className }: CompositionTooltipContentProps = $props();

	const ctx = getCompositionChart('CompositionTooltipContent');
	const column = $derived(ctx.column);
</script>

{#if column}
	<span class={cn('block w-72 max-w-full min-w-0', className)}>
		<span class="mb-2 block text-xs font-medium">{column.id}</span>
		{#if column.valid}
			<span class="grid gap-2">
				{#each column.segments as row (row.id)}
					<span class="flex items-center gap-2 text-[11px]">
						<span
							aria-hidden="true"
							class="size-1.5 shrink-0 rounded-full"
							style="background-color: {row.color}"
						></span>
						<span class="min-w-0 flex-1 truncate">{row.name}</span>
						<span
							class="max-w-28 shrink-0 truncate text-muted-foreground tabular-nums"
							title={ctx.formatValue(row.value ?? 0)}
						>
							<NumberTicker
								value={row.value ?? 0}
								format={() => ctx.formatValue(row.value ?? 0)}
								startOnView={false}
								duration={0.2}
								stagger={0}
								class="whitespace-pre"
							/>
						</span>
						<span class="w-12 shrink-0 text-right font-mono tabular-nums">
							<NumberTicker
								value={row.share}
								format={() => row.share.toFixed(1)}
								suffix="%"
								startOnView={false}
								duration={0.2}
								stagger={0}
							/>
						</span>
					</span>
				{/each}
			</span>
		{:else}
			<span class="block text-xs text-muted-foreground">{ctx.t('incomplete')}</span>
		{/if}
	</span>
{/if}
