<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { DateRangePickerMessages } from './messages';
	import type { DateRange, DateRangePreset } from './types';
	import { useDateRangePickerContext } from './context.svelte';

	export type { DateRange, DateRangePreset, DateRangePickerMessages };

	export interface DateRangePickerProps {
		/**
		 * In single mode, activation selects one day. Values and presets use `from`
		 * as the selected day and callbacks report that day as both endpoints.
		 * Default "range".
		 */
		mode?: 'range' | 'single';
		/** The selected range, for controlled use (`bind:value`). `null` means no selection. */
		value?: DateRange | null;
		/** The initial range when uncontrolled. Default: null */
		defaultValue?: DateRange | null;
		/** Called with the new range, or `null` when cleared, when the selection changes. */
		onValueChange?: (range: DateRange | null) => void;
		/** Month shown first, as YYYY-MM-DD. Defaults to the range start or today. */
		defaultMonth?: string;
		/** Earliest selectable date, as YYYY-MM-DD. */
		min?: string;
		/** Latest selectable date, as YYYY-MM-DD. */
		max?: string;
		/** Return true for a YYYY-MM-DD date that cannot be picked or spanned. */
		isDateDisabled?: (date: string) => boolean;
		/** Quick-pick ranges shown as buttons below the calendar. Default: [] */
		presets?: DateRangePreset[];
		/** BCP 47 locale for month, weekday and date formats. Defaults to the app locale. */
		locale?: string;
		/** Accessible name for the calendar and trigger. Default: "Choose a date range" */
		label?: string;
		/** Disables every date and control. Default: false */
		disabled?: boolean;
		/** Move focus to the active date on mount, for use inside a popover. Default false */
		autoFocus?: boolean;
		/** Show the selection summary above the calendar. Default true. */
		showSummary?: boolean;
		/** Classes merged onto the inline calendar, or the popover root when composing children. */
		class?: string;
		/** Compose custom controls; omitted children render the inline calendar. */
		children?: Snippet;
		/** Whether the popover is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the popover starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the next open state when the popover opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Close an open popover after a single date, complete range or preset. Default false. */
		closeOnSelect?: boolean;
		/** Override any built-in string. */
		labels?: Partial<DateRangePickerMessages>;
	}

	/** State shared by built-in parts and custom date range controls. */
	export function useDateRangePicker() {
		const ctx = useDateRangePickerContext('useDateRangePicker');
		return {
			get value() {
				return ctx.value;
			},
			setValue: ctx.change,
			get open() {
				return ctx.open;
			},
			setOpen: ctx.setOpen,
			get month() {
				return ctx.month;
			},
			get view() {
				return ctx.view;
			},
			get label() {
				return ctx.label;
			},
			get locale() {
				return ctx.locale;
			},
			get disabled() {
				return ctx.disabled;
			},
			selectDate: ctx.select,
			clear: ctx.clear,
			goToMonth: ctx.goToMonth,
			previous: () => !ctx.previousDisabled && ctx.page(-1),
			next: () => !ctx.nextDisabled && ctx.page(1),
			get previousDisabled() {
				return ctx.previousDisabled;
			},
			get nextDisabled() {
				return ctx.nextDisabled;
			},
			chooseMonth: () => ctx.openChoices('months'),
			chooseYear: () => ctx.openChoices('years')
		};
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import MorphPopover from '../popover-morph.svelte';
	import { cn } from '../../../utils';
	import { DATE_RANGE_PICKER_KEY } from './context.svelte';
	import Calendar from './calendar.svelte';
	import { createDateRangePickerController } from './use-date-range-picker.svelte';

	let {
		mode = 'range',
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		defaultMonth,
		min,
		max,
		isDateDisabled,
		presets = [],
		locale,
		label,
		disabled = false,
		autoFocus = false,
		showSummary = true,
		class: className,
		children,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		closeOnSelect = false,
		labels
	}: DateRangePickerProps = $props();

	const ctx = createDateRangePickerController({
		mode: () => mode,
		value: () => valueProp,
		setValueProp: (next) => {
			valueProp = next;
		},
		defaultValue: untrack(() => defaultValue),
		onValueChange: (range) => onValueChange?.(range),
		defaultMonth: untrack(() => defaultMonth),
		min: () => min,
		max: () => max,
		isDateDisabled: () => isDateDisabled,
		presets: () => presets,
		locale: () => locale,
		label: () => label,
		disabled: () => disabled,
		autoFocus: () => autoFocus,
		showSummary: () => showSummary,
		open: () => openProp,
		defaultOpen: untrack(() => defaultOpen),
		setOpenProp: (next) => {
			openProp = next;
		},
		onOpenChange: (next) => onOpenChange?.(next),
		closeOnSelect: () => closeOnSelect,
		labels: () => labels
	});

	setContext(DATE_RANGE_PICKER_KEY, ctx);
</script>

<!-- Range state and popover root. Without children, renders the inline calendar. -->
<MorphPopover
	open={ctx.open}
	onOpenChange={(next) => ctx.setOpen(next)}
	class={cn('max-w-full', children !== undefined && className)}
>
	{#if children !== undefined}
		{@render children()}
	{:else}
		<Calendar class={className} />
	{/if}
	{#if ctx.single}
		<span role="status" class="sr-only">{ctx.announcement}</span>
	{/if}
</MorphPopover>
