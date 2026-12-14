<script lang="ts" module>
	export interface DateRangePickerHeaderProps {
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';
	import { parse } from './date-utils';

	let { class: className }: DateRangePickerHeaderProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerHeader');

	const iconClass =
		'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30';

	const previousLabel = $derived(
		ctx.t(
			ctx.view === 'years'
				? 'previousYears'
				: ctx.view === 'months'
					? 'previousYear'
					: 'previousMonth'
		)
	);
	const nextLabel = $derived(
		ctx.t(ctx.view === 'years' ? 'nextYears' : ctx.view === 'months' ? 'nextYear' : 'nextMonth')
	);

	let monthTriggerEl = $state<HTMLButtonElement | null>(null);
	let yearTriggerEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		ctx.registerMonthTrigger(monthTriggerEl);
		return () => ctx.registerMonthTrigger(null);
	});
	$effect(() => {
		ctx.registerYearTrigger(yearTriggerEl);
		return () => ctx.registerYearTrigger(null);
	});
</script>

{#snippet previousTip()}
	{previousLabel}
{/snippet}
{#snippet nextTip()}
	{nextLabel}
{/snippet}

<div class={cn('mb-2 flex items-center justify-between gap-1', className)}>
	<div class="flex min-w-0 items-center gap-0.5">
		<button
			bind:this={monthTriggerEl}
			type="button"
			aria-label={ctx.t('chooseMonth')}
			aria-expanded={ctx.view === 'months'}
			aria-controls={ctx.view === 'months' ? ctx.choicesId : undefined}
			disabled={ctx.disabled}
			onclick={() => ctx.openChoices('months')}
			class={cn(
				'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
				ctx.view === 'years' && 'hidden'
			)}
		>
			{ctx.monthNameFormat.format(parse(ctx.month))}
			<ChevronDown
				size={12}
				aria-hidden="true"
				class={cn('text-muted-foreground', ctx.view === 'months' && 'rotate-180')}
			/>
		</button>
		<button
			bind:this={yearTriggerEl}
			type="button"
			aria-label={ctx.t('chooseYear')}
			aria-expanded={ctx.view === 'years'}
			aria-controls={ctx.view === 'years' ? ctx.choicesId : undefined}
			disabled={ctx.disabled}
			onclick={() => ctx.openChoices('years')}
			class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground tabular-nums transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
		>
			{ctx.view === 'years' ? `${ctx.yearPage}–${ctx.yearPageEnd}` : ctx.year}
			<ChevronDown size={12} aria-hidden="true" class={cn(ctx.view === 'years' && 'rotate-180')} />
		</button>
	</div>
	<div class="flex shrink-0 gap-0.5">
		<Tooltip content={previousTip} side="top">
			<button
				type="button"
				aria-label={previousLabel}
				disabled={ctx.previousDisabled}
				class={iconClass}
				onclick={() => ctx.page(-1)}
			>
				<ChevronLeft size={16} aria-hidden="true" />
			</button>
		</Tooltip>
		<Tooltip content={nextTip} side="top">
			<button
				type="button"
				aria-label={nextLabel}
				disabled={ctx.nextDisabled}
				hidden={ctx.view === 'years' && ctx.nextDisabled}
				class={cn(iconClass, ctx.view === 'years' && ctx.nextDisabled && 'hidden')}
				onclick={() => ctx.page(1)}
			>
				<ChevronRight size={16} aria-hidden="true" />
			</button>
		</Tooltip>
	</div>
</div>
