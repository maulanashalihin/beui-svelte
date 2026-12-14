<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CollapsibleTriggerProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { COLLAPSIBLE_KEY, type CollapsibleContextValue } from './collapsible.svelte';

	let {
		class: className,
		children,
		onclick,
		disabled,
		...rest
	}: CollapsibleTriggerProps = $props();

	const ctx = getContext<CollapsibleContextValue>(COLLAPSIBLE_KEY);
	if (!ctx) throw new Error('CollapsibleTrigger must be used within <Collapsible>');

	const unavailable = $derived(ctx.disabled || disabled);
</script>

<button
	type="button"
	id={ctx.triggerId}
	bind:this={ctx.triggerEl}
	disabled={unavailable}
	aria-expanded={ctx.open}
	aria-controls={ctx.contentId}
	data-slot="collapsible-trigger"
	data-state={ctx.open ? 'open' : 'closed'}
	data-disabled={unavailable || undefined}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented && !unavailable) ctx.toggle();
	}}
	class={cn(
		'flex min-h-10 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-medium outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
		className
	)}
	{...rest}
>
	{@render children?.()}
</button>
