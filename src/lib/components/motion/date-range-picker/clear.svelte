<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerClearProps {
		/** Button content. Defaults to "Clear". */
		children?: Snippet;
		/** Classes merged onto the button. */
		class?: string;
		/** Disables the button in addition to the root's disabled state. */
		disabled?: boolean;
		/** Accessible name for the button. */
		'aria-label'?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';

	let {
		children,
		class: className,
		disabled,
		'aria-label': ariaLabel
	}: DateRangePickerClearProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerClear');
</script>

<button
	type="button"
	aria-label={ariaLabel ?? ctx.t(ctx.single ? 'singleClearLabel' : 'clearLabel')}
	disabled={disabled || ctx.disabled || !ctx.value}
	class={cn(
		'rounded-full px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-30',
		className
	)}
	onclick={(event) => {
		if (!event.defaultPrevented) ctx.clear();
	}}
>
	{#if children}
		{@render children()}
	{:else}
		{ctx.t('clear')}
	{/if}
</button>
