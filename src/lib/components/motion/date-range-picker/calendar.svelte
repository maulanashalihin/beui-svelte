<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerCalendarProps {
		/** Show the selected range summary above the default layout. Default: the root's showSummary. */
		showSummary?: boolean;
		/** Classes merged onto the section element. */
		class?: string;
		/** Accessible name for the calendar. Default: the root's label. */
		'aria-label'?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';
	import { parse } from './date-utils';
	import Footer from './footer.svelte';
	import Grid from './grid.svelte';
	import Header from './header.svelte';
	import Summary from './summary.svelte';

	let {
		showSummary,
		class: className,
		'aria-label': ariaLabel,
		children
	}: DateRangePickerCalendarProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerCalendar');
</script>

<!-- Calendar surface; arrange or omit its summary, header, grid and footer. -->
<section
	aria-label={ariaLabel ?? ctx.label}
	class={cn('w-80 max-w-full rounded-2xl border border-border bg-background p-3.5', className)}
>
	<h3 id={ctx.heading} aria-live="polite" class="sr-only">
		{ctx.monthFormat.format(parse(ctx.month))}
	</h3>
	{#if children !== undefined}
		{@render children()}
	{:else}
		{#if showSummary ?? ctx.showSummary}
			<Summary />
		{/if}
		<Header />
		<Grid />
		<Footer />
	{/if}
	<p id={ctx.help} class="sr-only">{ctx.t('help')}</p>
	{#if !ctx.single}
		<span role="status" class="sr-only">{ctx.announcement}</span>
	{/if}
</section>
