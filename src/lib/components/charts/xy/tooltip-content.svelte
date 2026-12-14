<script lang="ts" module>
	import type { XYChartT } from './messages';

	export type { XYChartT };

	export interface XYTooltipRow {
		/** Series id. */
		id: string;
		/** Series name. */
		name: string;
		/** Series color. */
		color: string;
		/** Sample value, or `null` for a gap. */
		value: number | null;
	}

	export interface XYTooltipContentProps {
		/** Heading above the rows (usually the category label). */
		title: string;
		/** One row per visible series. */
		rows: readonly XYTooltipRow[];
		/** Formats values for display. */
		formatValue: (value: number) => string;
		/** Optional total row under the series rows. */
		total?: number | null;
		/** Size to the content instead of a fixed panel width, for pointer-following readouts. Default: false */
		compact?: boolean;
		/** Message resolver for the shared `xyChart` strings. */
		t: XYChartT;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import { cn } from '../../../utils';

	let {
		title,
		rows,
		formatValue,
		total,
		compact = false,
		t,
		class: className
	}: XYTooltipContentProps = $props();
</script>

<span class={cn('block max-w-full min-w-0', compact ? 'min-w-36' : 'w-56', className)}>
	<span class={cn('block text-xs font-medium', compact ? 'mb-1.5' : 'mb-2')}>{title}</span>
	<span class={cn('grid', compact ? 'gap-1' : 'gap-1.5')}>
		{#each rows as row (row.id)}
			<span class="flex items-center gap-2 text-[11px]">
				<span
					aria-hidden="true"
					class="h-2.5 w-1 shrink-0 rounded-full"
					style="background-color: {row.color}"
				></span>
				<span class="min-w-0 flex-1 truncate pr-3 text-muted-foreground">{row.name}</span>
				<span class="shrink-0 font-mono tabular-nums">
					{#if row.value === null}
						{t('noData')}
					{:else}
						<NumberTicker
							value={row.value}
							format={() => formatValue(row.value as number)}
							startOnView={false}
							duration={0.2}
							stagger={0}
							class="whitespace-pre"
						/>
					{/if}
				</span>
			</span>
		{/each}
		{#if total !== undefined && total !== null}
			<span class="mt-0.5 flex items-center gap-2 border-t border-border pt-1.5 text-[11px]">
				<span class="flex-1 text-muted-foreground">{t('total')}</span>
				<span class="font-mono font-medium tabular-nums">
					<NumberTicker
						value={total}
						format={() => formatValue(total)}
						startOnView={false}
						duration={0.2}
						stagger={0}
						class="whitespace-pre"
					/>
				</span>
			</span>
		{/if}
	</span>
</span>
