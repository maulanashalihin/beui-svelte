<script lang="ts" module>
	import type { DateRangePickerProps } from './root.svelte';

	export interface DateRangePickerDropdownProps extends Omit<DateRangePickerProps, 'children'> {
		/** Trigger text while no range is picked. Default: "Select dates" */
		placeholder?: string;
		/** Classes merged onto the trigger button. */
		triggerClass?: string;
		/** Classes merged onto the calendar. */
		calendarClass?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import Calendar from './calendar.svelte';
	import Content from './content.svelte';
	import Root from './root.svelte';
	import Trigger from './trigger.svelte';

	let {
		placeholder,
		triggerClass,
		calendarClass,
		autoFocus = true,
		showSummary = false,
		value = $bindable(),
		open = $bindable(),
		...props
	}: DateRangePickerDropdownProps = $props();
</script>

<!-- Convenience composition of the root, trigger, content and calendar. -->
<Root {...props} bind:value bind:open {autoFocus} {showSummary}>
	<Trigger {placeholder} class={triggerClass} />
	<Content {autoFocus}>
		<Calendar class={cn('w-full rounded-none border-0', calendarClass)} />
	</Content>
</Root>
