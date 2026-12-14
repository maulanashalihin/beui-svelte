<script lang="ts" module>
	export interface DateRangePickerSummaryProps {
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ArrowRight } from 'lucide-svelte';
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';
	import { parse } from './date-utils';

	let { class: className }: DateRangePickerSummaryProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerSummary');
</script>

<div
	class={cn(
		'mb-2.5 grid items-center gap-2 rounded-2xl border border-border bg-muted/30 px-3.5 py-2',
		!ctx.single && 'grid-cols-[1fr_auto_1fr]',
		className
	)}
>
	<div class="min-w-0">
		<p class="mb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
			{ctx.t(ctx.single ? 'singleSummaryLabel' : 'startDate')}
		</p>
		<p class="text-sm font-medium tabular-nums">
			{ctx.value ? ctx.shortFormat.format(parse(ctx.value.from)) : ctx.t('selectDate')}
		</p>
	</div>
	{#if !ctx.single}
		<ArrowRight size={14} class="text-muted-foreground/60" aria-hidden="true" />
		<div class="min-w-0">
			<p class="mb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
				{ctx.t('endDate')}
			</p>
			<p class={cn('text-sm font-medium tabular-nums', !ctx.value?.to && 'text-muted-foreground')}>
				{ctx.value?.to ? ctx.shortFormat.format(parse(ctx.value.to)) : ctx.t('selectDate')}
			</p>
		</div>
	{/if}
</div>
