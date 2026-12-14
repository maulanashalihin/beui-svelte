<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface SelectTriggerProps {
		/** Classes merged onto the trigger button. */
		class?: string;
		children?: Snippet;
	}

	const TRIGGER_RADIUS = 20;

	/** [0, .2, .4, 1] -> [20, 0, 0, 20]: the near edge flattens as the panel attaches. */
	function nearRadius(p: number) {
		const t = Math.min(1, Math.max(0, p));
		if (t < 0.2) return TRIGGER_RADIUS * (1 - t / 0.2);
		if (t < 0.4) return 0;
		return TRIGGER_RADIUS * ((t - 0.4) / 0.6);
	}
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { SELECT_KEY, type SelectContextValue } from './select.svelte';

	let { class: className, children }: SelectTriggerProps = $props();

	const ctx = getContext<SelectContextValue>(SELECT_KEY);
	if (!ctx) throw new Error('SelectTrigger must be used within <Select>');

	const isTop = $derived(ctx.placement === 'top');
	const near = $derived(nearRadius(ctx.progress.current));
	const rotate = $derived(ctx.reduce ? (ctx.open ? 180 : 0) : Math.min(1, Math.max(0, ctx.progress.current)) * 180);
</script>

<button
	type="button"
	id={ctx.triggerId}
	disabled={ctx.disabled}
	aria-haspopup="listbox"
	aria-expanded={ctx.open}
	aria-controls={ctx.listId}
	onclick={(event) => ctx.setOpen(!ctx.open, false, event.detail === 0)}
	onkeydown={(event) => {
		if (!ctx.open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
			event.preventDefault();
			ctx.setOpen(true, false, true);
		}
	}}
	style="border-top-left-radius: {ctx.reduce || !isTop ? TRIGGER_RADIUS : near}px; border-top-right-radius: {ctx.reduce || !isTop
		? TRIGGER_RADIUS
		: near}px; border-bottom-left-radius: {ctx.reduce || isTop ? TRIGGER_RADIUS : near}px; border-bottom-right-radius: {ctx.reduce || isTop
		? TRIGGER_RADIUS
		: near}px;"
	class={cn(
		'relative z-10 flex h-10 w-full items-center justify-between gap-2 border border-border bg-background px-4 text-sm text-foreground outline-none transition-colors',
		'hover:border-(--color-border-strong) focus-visible:ring-2 focus-visible:ring-foreground/20',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
>
	{@render children?.()}
	<span aria-hidden="true" class="text-muted-foreground" style="transform: rotate({rotate}deg);">
		<ChevronDown class="h-4 w-4" />
	</span>
</button>
