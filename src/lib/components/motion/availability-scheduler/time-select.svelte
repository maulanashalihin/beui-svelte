<script lang="ts" module>
	import type { TimeOption } from './types';

	export interface TimeSelectProps {
		/** The selected time value (`"09:00"`). */
		value: string;
		/** Called with the newly picked time value. */
		onChange: (v: string) => void;
		/** Whether the panel is open, held by the scheduler (one at a time). */
		open: boolean;
		/** Called when the panel opens or closes. */
		onOpenChange: (open: boolean) => void;
		/** The times on offer for this field. */
		options: TimeOption[];
	}
</script>

<script lang="ts">
	import Select from '../select.svelte';
	import SelectContent from '../select-content.svelte';
	import SelectItem from '../select-item.svelte';
	import SelectTrigger from '../select-trigger.svelte';
	import SelectValue from '../select-value.svelte';

	let { value, onChange, open, onOpenChange, options }: TimeSelectProps = $props();
</script>

<!-- Time field: the library Select, with the option list capped so the panel
     measures a small height and scrolls instead of unfolding all 48 options. -->
<Select {value} onValueChange={onChange} {open} {onOpenChange} class="w-full">
	<SelectTrigger class="tabular-nums">
		<SelectValue class="whitespace-nowrap" />
	</SelectTrigger>
	<SelectContent>
		<div class="max-h-56 overflow-y-auto overscroll-contain">
			{#each options as option (option.value)}
				<SelectItem value={option.value} labelText={option.label} class="tabular-nums">
					{option.label}
				</SelectItem>
			{/each}
		</div>
	</SelectContent>
</Select>
