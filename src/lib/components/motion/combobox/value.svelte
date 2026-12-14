<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ComboboxValueProps {
		/** Shown while nothing is selected. Default: "Select an option" */
		placeholder?: string;
		/**
		 * Render snippet receiving the selected value and its label. A snippet
		 * that ignores both renders static content instead.
		 */
		children?: Snippet<[string | undefined, string | undefined]>;
		/** Classes merged onto the value text. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useComboboxContext } from './context.svelte';

	let { placeholder, children, class: className }: ComboboxValueProps = $props();

	const ctx = useComboboxContext('ComboboxValue');

	const label = $derived(ctx.labelFor(ctx.value));
	const text = $derived(label ?? placeholder ?? ctx.t('valuePlaceholder'));
</script>

<span
	class={cn(
		'block truncate',
		ctx.value === undefined ? 'text-muted-foreground' : 'text-foreground',
		className
	)}
>
	{#if children}
		{@render children(ctx.value, label)}
	{:else}
		{text}
	{/if}
</span>
