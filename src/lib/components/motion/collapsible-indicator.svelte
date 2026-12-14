<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CollapsibleIndicatorProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { cn } from '../../utils';
	import { COLLAPSIBLE_KEY, type CollapsibleContextValue } from './collapsible.svelte';

	let { class: className, children, ...rest }: CollapsibleIndicatorProps = $props();

	const ctx = getContext<CollapsibleContextValue>(COLLAPSIBLE_KEY);
	if (!ctx) throw new Error('CollapsibleIndicator must be used within <Collapsible>');

	const rotate = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		rotate.target = ctx.open ? 180 : 0;
		if (ctx.reduce) void rotate.set(ctx.open ? 180 : 0, { instant: true });
	});
</script>

<span
	aria-hidden="true"
	data-slot="collapsible-indicator"
	class={cn(
		'ml-auto inline-flex shrink-0 items-center justify-center text-muted-foreground',
		className
	)}
	style="transform: rotate({rotate.current}deg);"
	{...rest}
>
	{#if children}{@render children()}{:else}<ChevronDown class="size-4" />{/if}
</span>
