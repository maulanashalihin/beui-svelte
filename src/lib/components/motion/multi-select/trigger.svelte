<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MultiSelectTriggerProps {
		children?: Snippet;
		/** Classes merged onto the trigger element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ChevronsUpDown } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { cn } from '../../../utils';
	import { useMultiSelectContext } from './context.svelte';

	let { children, class: className }: MultiSelectTriggerProps = $props();

	const ctx = useMultiSelectContext('MultiSelectTrigger');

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
		const target = event.target as HTMLElement;
		if (
			ctx.disabled ||
			target === ctx.inputEl ||
			target.closest('[data-multi-select-remove]')
		) {
			return;
		}
		event.preventDefault();
		ctx.inputEl?.focus({ preventScroll: true });
		ctx.setOpen(true);
	}}
	class={cn(
		'relative z-20 flex min-h-11 w-full min-w-52 cursor-text items-center gap-2 rounded-[22px] border border-border bg-transparent px-2.5 py-1.5 text-sm text-foreground transition-[border-color] hover:border-(--color-border-strong)',
		'focus-within:ring-2 focus-within:ring-foreground/20',
		ctx.disabled && 'pointer-events-none opacity-50',
		className
	)}
>
	<div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
		{@render children?.()}
	</div>
	<ChevronsUpDown aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
</div>
