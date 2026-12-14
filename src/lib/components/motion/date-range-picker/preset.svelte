<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { DateRange } from './types';

	export interface DateRangePickerPresetProps {
		/** Range selected when this preset is pressed. */
		value: DateRange;
		/** Accessible preset name and selection announcement. */
		label: string;
		/** Button content. Defaults to the label. */
		children?: Snippet;
		/** Classes merged onto the button. */
		class?: string;
		/** Disables the button in addition to availability. */
		disabled?: boolean;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';

	let {
		value,
		label,
		children,
		class: className,
		disabled
	}: DateRangePickerPresetProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerPreset');
	const selected = $derived(
		ctx.value?.from === value.from && (ctx.single || ctx.value?.to === value.to)
	);
</script>

<button
	type="button"
	aria-label={label}
	aria-pressed={selected}
	disabled={disabled || !ctx.rangeAvailable(value)}
	class={cn(
		'rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40',
		selected
			? 'bg-primary text-primary-foreground'
			: 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
		className
	)}
	onclick={(event) => {
		if (!event.defaultPrevented) ctx.selectPreset(value, label);
	}}
>
	{#if children}
		{@render children()}
	{:else}
		{label}
	{/if}
</button>
