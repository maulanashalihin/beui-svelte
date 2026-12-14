<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface SortableListUndoProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the undo button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Undo2 } from 'lucide-svelte';
	import { cn } from '../../../utils';
	import { useSortableListContext } from './context.svelte';

	let {
		class: className,
		children,
		disabled,
		onclick,
		...rest
	}: SortableListUndoProps = $props();

	const ctx = useSortableListContext('SortableListUndo');
</script>

<button
	{...rest}
	type="button"
	disabled={disabled || ctx.disabled || !ctx.canUndo}
	class={cn(
		'mt-4 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
		className
	)}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) ctx.undo();
	}}
>
	{#if children}
		{@render children()}
	{:else}
		<Undo2 size={13} aria-hidden="true" />
		{ctx.t('undo')}
	{/if}
</button>
