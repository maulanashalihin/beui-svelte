<script lang="ts" module>
	export interface SelectValueProps {
		/** Text shown while nothing is selected. Default: "Select" */
		placeholder?: string;
		/** Classes merged onto the label wrapper. */
		class?: string;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';
	import { SELECT_KEY, type SelectContextValue } from './select.svelte';

	let { placeholder, class: className }: SelectValueProps = $props();

	const ctx = getContext<SelectContextValue>(SELECT_KEY);
	if (!ctx) throw new Error('SelectValue must be used within <Select>');

	const label = $derived(ctx.labelFor(ctx.value));
	const text = $derived(label ?? placeholder ?? 'Select');
</script>

<!-- Both labels share one grid cell, so the outgoing one never takes space
	or moves the chevron, and both truncate the same way. -->
<span class={cn('grid min-w-0 flex-1 overflow-hidden text-left', className)}>
	{#if ctx.instant}
		<span
			class={cn(
				'col-start-1 row-start-1 block truncate',
				label ? 'text-foreground' : 'text-muted-foreground'
			)}
		>
			{text}
		</span>
	{:else}
		<ActionSwapText
			value={text}
			animation="roll"
			{text}
			class={cn('col-start-1 row-start-1 block truncate', label ? 'text-foreground' : 'text-muted-foreground')}
		/>
	{/if}
</span>
