<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerSelectionProps {
		/** Classes merged onto the paragraph. */
		class?: string;
		/** Custom selection text. In single mode this overrides the hidden default. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';

	let { class: className, children }: DateRangePickerSelectionProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerSelection');
</script>

{#if !(ctx.single && children == null)}
	<p class={cn('text-xs text-muted-foreground', className)}>
		{#if children}
			{@render children()}
		{:else if ctx.dayCount}
			{ctx.t(ctx.dayCount === 1 ? 'daySelected' : 'daysSelected', { count: ctx.dayCount })}
		{:else if ctx.value}
			{ctx.t('chooseEndDate')}
		{:else}
			{ctx.t('chooseStartDate')}
		{/if}
	</p>
{/if}
