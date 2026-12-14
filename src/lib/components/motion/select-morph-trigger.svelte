<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MorphSelectTriggerProps {
		/** Classes merged onto the trigger button. */
		class?: string;
		children?: Snippet;
	}

	// Trigger and panel header share this row so the morph stays seamless.
	const ROW = 'flex h-10 w-full items-center justify-between gap-2 px-4 text-sm';
	// The closed trigger is a pill (half its h-10 height).
	const TRIGGER_RADIUS = 20;
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { getContext, onDestroy } from 'svelte';
	import { cn } from '../../utils';
	import { MORPH_SELECT_KEY, type MorphSelectContextValue } from './select-morph.svelte';

	let { class: className, children }: MorphSelectTriggerProps = $props();

	const ctx = getContext<MorphSelectContextValue>(MORPH_SELECT_KEY);
	if (!ctx) throw new Error('MorphSelectTrigger must be used within <MorphSelect>');

	let buttonEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		ctx.triggerEl = buttonEl;
	});
	onDestroy(() => {
		if (ctx.triggerEl === buttonEl) ctx.triggerEl = null;
	});
</script>

<!-- Invisible sizer reserves the closed height (the morph surface is
	absolute, so this keeps surrounding layout from shifting). -->
<div aria-hidden="true" inert class={cn(ROW, 'invisible rounded-full border border-border')}></div>

<button
	bind:this={buttonEl}
	type="button"
	id={ctx.triggerId}
	disabled={ctx.disabled}
	inert={ctx.open || undefined}
	aria-haspopup="listbox"
	aria-expanded={ctx.open}
	aria-controls={ctx.listId}
	onclick={(event) => ctx.setOpen(true, false, event.detail === 0)}
	onkeydown={(event) => {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			ctx.setOpen(true, false, true);
		}
	}}
	style="border-radius: {TRIGGER_RADIUS}px;"
	class={cn(
		ROW,
		'absolute inset-x-0 top-0 z-10 border border-border bg-background text-foreground outline-none transition-colors',
		'hover:border-(--color-border-strong) focus-visible:ring-2 focus-visible:ring-foreground/20',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
>
	<span class="min-w-0 truncate">{@render children?.()}</span>
	<span aria-hidden="true" class="text-muted-foreground">
		<ChevronDown class="h-4 w-4" />
	</span>
</button>
