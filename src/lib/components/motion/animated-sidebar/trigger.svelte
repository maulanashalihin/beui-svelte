<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarTriggerProps
		extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the button element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useAnimatedSidebar } from './context.svelte';

	let {
		class: className,
		onclick,
		type = 'button',
		'aria-label': ariaLabelProp,
		children,
		...rest
	}: AnimatedSidebarTriggerProps = $props();

	const ctx = useAnimatedSidebar();
	const expanded = $derived(ctx.isMobile ? ctx.openMobile : ctx.open);
</script>

<button
	bind:this={ctx.triggerEl}
	{...rest}
	{type}
	aria-label={ariaLabelProp ?? ctx.t('toggle')}
	aria-expanded={expanded}
	data-slot="sidebar-trigger"
	data-state={expanded ? 'expanded' : 'collapsed'}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) ctx.toggleSidebar();
	}}
	class={cn(
		'inline-flex size-10 shrink-0 items-center justify-center rounded-full outline-none',
		'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
		className
	)}
>
	{@render children?.()}
</button>
