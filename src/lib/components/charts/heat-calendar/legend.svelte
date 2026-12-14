<script lang="ts" module>
	export interface HeatCalendarLegendProps {
		/** Classes merged onto the legend row. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getHeatCalendar } from './context.svelte';
	import { STEPS } from './utils';

	let { class: className }: HeatCalendarLegendProps = $props();

	const ctx = getHeatCalendar('HeatCalendarLegend');
</script>

<div class={cn('mt-3 flex flex-wrap items-center justify-between gap-3', className)}>
	<span class="text-xs text-muted-foreground">
		{ctx.start && ctx.end
			? ctx.t('range', { start: ctx.formats.range.format(ctx.start), end: ctx.formats.range.format(ctx.end) })
			: ' '}
	</span>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span class="flex items-center gap-1" onpointerleave={() => ctx.setStep(null)}>
		<span class="mr-0.5 text-xs text-muted-foreground">{ctx.t('less')}</span>
		{#each STEPS as s, i (s)}
			<button
				type="button"
				aria-label={ctx.t('level', { level: i })}
				aria-pressed={ctx.step === i}
				onpointerenter={() => {
					if (ctx.canHover) ctx.setStep(i);
				}}
				onfocus={() => ctx.setStep(i)}
				onblur={() => ctx.setStep(null)}
				onclick={() => ctx.setStep(ctx.step === i ? null : i)}
				class="size-3 rounded-[3px] transition-transform duration-150"
				style="background: {ctx.fill(i)}; transform: {!ctx.reduce && ctx.step === i ? 'scale(1.25)' : undefined};"
			></button>
		{/each}
		<span class="ml-0.5 text-xs text-muted-foreground">{ctx.t('more')}</span>
	</span>
</div>
