<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerTriggerProps {
		/** Shown while no range is picked. Default: "Select dates" */
		placeholder?: string;
		/** Classes merged onto the button. */
		class?: string;
		/** Disables the button in addition to the root's disabled state. */
		disabled?: boolean;
		/** Accessible name for the trigger. */
		'aria-label'?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { CalendarDays, ChevronDown } from 'lucide-svelte';
	import MorphPopoverTrigger from '../popover-morph-trigger.svelte';
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';
	import { parse } from './date-utils';

	let {
		placeholder: placeholderProp,
		class: className,
		disabled,
		'aria-label': ariaLabel,
		children
	}: DateRangePickerTriggerProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerTrigger');

	let buttonEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		ctx.registerTrigger(buttonEl);
		return () => ctx.registerTrigger(null);
	});

	const placeholder = $derived(
		placeholderProp ?? ctx.t(ctx.single ? 'singlePlaceholder' : 'placeholder')
	);
	const sameYear = $derived(
		Boolean(ctx.value?.to) && ctx.value?.from.slice(0, 4) === ctx.value?.to?.slice(0, 4)
	);
	const summary = $derived.by(() => {
		if (!ctx.value) return placeholder;
		if (ctx.single) return ctx.shortFormat.format(parse(ctx.value.from));
		const fromFormat = sameYear ? ctx.shortNoYearFormat : ctx.shortFormat;
		return `${fromFormat.format(parse(ctx.value.from))} – ${ctx.value.to ? ctx.shortFormat.format(parse(ctx.value.to)) : ctx.t('selectEnd')}`;
	});
</script>

<MorphPopoverTrigger asChild>
	<button
		bind:this={buttonEl}
		type="button"
		disabled={disabled || ctx.disabled}
		aria-label={ariaLabel ?? ctx.t('triggerLabel', { label: ctx.label, summary })}
		class={cn(
			'inline-flex h-10 w-fit max-w-full items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40',
			className
		)}
		style="border-radius: 9999px;"
	>
		{#if children != null}
			<span class="inline-flex min-w-0 items-center gap-2">
				{@render children()}
			</span>
		{:else}
			<span class="shrink-0 text-muted-foreground" aria-hidden="true">
				<CalendarDays size={15} />
			</span>
			<span class="min-w-0 truncate tabular-nums">{summary}</span>
			<span class="shrink-0 text-muted-foreground" aria-hidden="true">
				<ChevronDown size={13} class={cn(ctx.open && 'rotate-180')} />
			</span>
		{/if}
	</button>
</MorphPopoverTrigger>
