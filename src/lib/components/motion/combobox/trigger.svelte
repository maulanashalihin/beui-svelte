<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ComboboxTriggerProps {
		children?: Snippet;
		/** Classes merged onto the trigger field. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ChevronsUpDown } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { cn } from '../../../utils';
	import { useComboboxContext } from './context.svelte';

	let { children, class: className }: ComboboxTriggerProps = $props();

	const ctx = useComboboxContext('ComboboxTrigger');

	let triggerEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.triggerEl = triggerEl;
	});
	onDestroy(() => {
		if (ctx.triggerEl === triggerEl) ctx.triggerEl = null;
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={triggerEl}
	id={ctx.triggerId}
	data-state={ctx.open ? 'open' : 'closed'}
	onpointerdown={(event) => {
		if (ctx.disabled || event.target === ctx.inputEl) return;
		event.preventDefault();
		ctx.inputEl?.focus({ preventScroll: true });
		ctx.setOpen(true);
	}}
	class={cn(
		'relative z-20 flex h-10 w-full min-w-52 cursor-text items-center justify-between gap-3 rounded-full border border-border bg-transparent px-4 text-sm text-foreground transition-[border-color] hover:border-(--color-border-strong)',
		'focus-within:ring-2 focus-within:ring-foreground/20',
		ctx.disabled && 'pointer-events-none opacity-50',
		className
	)}
>
	<span class="min-w-0 flex-1 text-left">{@render children?.()}</span>
	<span aria-hidden="true" class="shrink-0 text-muted-foreground">
		<ChevronsUpDown class="size-4" />
	</span>
</div>
