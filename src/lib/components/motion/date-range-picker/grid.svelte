<script lang="ts" module>
	import { easeOut } from '../../../easing';

	export interface DateRangePickerGridProps {
		/** Classes merged onto the root element. */
		class?: string;
	}

	function monthSlide(
		_node: HTMLElement,
		params: { direction: number; reduce: boolean; mode: 'in' | 'out' }
	) {
		const fromX = params.mode === 'in' ? params.direction * 12 : params.direction * -8;
		return {
			duration: params.reduce ? 100 : params.mode === 'in' ? 180 : 120,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}; transform: translateX(${(1 - t) * fromX}px);`
		};
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import CalendarChoices from './calendar-choices.svelte';
	import { useDateRangePickerContext } from './context.svelte';
	import { parse } from './date-utils';

	let { class: className }: DateRangePickerGridProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerGrid');

	let gridEl = $state<HTMLTableElement | null>(null);
	$effect(() => {
		ctx.registerGrid(gridEl);
		return () => ctx.registerGrid(null);
	});

	const viewKey = $derived(
		ctx.view === 'days' ? ctx.month : `${ctx.view}-${ctx.view === 'years' ? ctx.yearPage : ctx.year}`
	);
	const choicesLabel = $derived(
		ctx.view === 'months'
			? ctx.t('monthChoices', { year: String(ctx.year) })
			: ctx.t('yearChoices', { start: String(ctx.yearPage), end: String(ctx.yearPageEnd) })
	);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	role="presentation"
	class={cn('overflow-hidden', className)}
	onpointerleave={() => ctx.setPreview(null)}
>
	{#key viewKey}
		<div
			in:monthSlide={{ direction: ctx.direction, reduce: ctx.reduce, mode: 'in' }}
			out:monthSlide={{ direction: ctx.direction, reduce: ctx.reduce, mode: 'out' }}
		>
			{#if ctx.view !== 'days'}
				<CalendarChoices
					id={ctx.choicesId}
					label={choicesLabel}
					choices={ctx.choices}
					selected={ctx.view === 'months' ? ctx.month : String(ctx.year)}
					focusOnMount={ctx.focusChoices}
					reduce={ctx.reduce}
					onClose={() => ctx.closeChoices()}
					onSelect={(choiceId) =>
						ctx.goToMonth(
							ctx.view === 'months'
								? choiceId
								: `${choiceId.padStart(4, '0')}-${ctx.month.slice(5, 7)}-01`
						)}
				/>
			{:else}
				<table
					bind:this={gridEl}
					role="grid"
					aria-labelledby={ctx.heading}
					aria-describedby={ctx.help}
					tabindex={ctx.active === null ? 0 : undefined}
					class="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1 select-none"
				>
					<thead>
						<tr>
							{#each ctx.weekdays as day (day.long)}
								<th
									scope="col"
									abbr={day.long}
									class="h-6 pb-1.5 text-center text-[11px] font-medium text-muted-foreground"
								>
									{day.short}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each ctx.weeks as week (week.start)}
							<tr>
								{#each week.dates as date, dayIndex (date ?? `empty-${dayIndex}`)}
									{@const inRange = Boolean(
										date &&
											ctx.shownRange &&
											date >= ctx.shownRange.from &&
											date <= (ctx.shownRange.to ?? ctx.shownRange.from)
									)}
									{@const endpoint = Boolean(
										date &&
											ctx.value &&
											(date === ctx.value.from || date === ctx.value.to)
									)}
									<td
										role="gridcell"
										aria-selected={date
											? Boolean(
													ctx.value &&
														date >= ctx.value.from &&
														date <= (ctx.value.to ?? ctx.value.from)
												)
											: undefined}
										onpointerenter={(event) => {
											if (
												ctx.canHover &&
												event.pointerType !== 'touch' &&
												date &&
												!ctx.unavailable(date) &&
												ctx.value &&
												!ctx.value.to
											)
												ctx.setPreview(date);
										}}
										class={cn(
											'relative h-8 p-0 text-center',
											inRange &&
												(dayIndex === 0 || date === ctx.shownRange?.from) &&
												'rounded-l-full',
											inRange &&
												(dayIndex === 6 ||
													date === ctx.shownRange?.to ||
													!ctx.shownRange?.to) &&
												'rounded-r-full'
										)}
									>
										{#if date}
											<span
												aria-hidden="true"
												// Range scrubbing follows immediately: independent cell
												// fades leave stale highlights behind a moving pointer.
												class={cn(
													'pointer-events-none absolute inset-y-0 rounded-[inherit] bg-primary/10',
													inRange ? 'opacity-100' : 'opacity-0'
												)}
												style="left: {endpoint &&
												(date === ctx.shownRange?.from || !week.dates[dayIndex - 1])
													? '50%'
													: 0}; right: {endpoint &&
												(date === (ctx.shownRange?.to ?? ctx.shownRange?.from) ||
													!week.dates[dayIndex + 1])
													? '50%'
													: 0};"
											></span>
										{/if}
										{#if date}
											<button
												type="button"
												disabled={ctx.unavailable(date)}
												aria-label={ctx.dateFormat.format(parse(date))}
												aria-current={date === ctx.today ? 'date' : undefined}
												tabindex={date === ctx.active ? 0 : -1}
												onclick={() => ctx.select(date)}
												onfocus={() => {
													ctx.setCursor(date);
													if (ctx.value && !ctx.value.to) ctx.setPreview(date);
												}}
												onkeydown={(event) => ctx.onKey(event, date)}
												class={cn(
													'relative mx-auto flex h-8 w-full max-w-8 items-center justify-center rounded-full text-xs tabular-nums focus-visible:ring-2 focus-visible:ring-muted-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:opacity-30',
													!ctx.reduce && 'active:scale-90',
													endpoint
														? 'bg-primary font-medium text-primary-foreground'
														: ctx.canHover &&
																!ctx.unavailable(date) &&
																!inRange &&
																'hover:bg-muted',
													date === ctx.today &&
														!endpoint &&
														'font-medium after:absolute after:bottom-1 after:size-0.75 after:rounded-full after:bg-current'
												)}
											>
												{new Date(parse(date)).getUTCDate()}
											</button>
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</div>
	{/key}
</div>
