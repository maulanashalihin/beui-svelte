<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarCloseProps extends Omit<HTMLButtonAttributes, 'class'> {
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
	}: AnimatedSidebarCloseProps = $props();

	const ctx = useAnimatedSidebar();
</script>

<button
	{...rest}
	{type}
	aria-label={ariaLabelProp ?? ctx.t('close')}
	data-slot="sidebar-close"
	onclick={(event) => {
		onclick?.(event);
		if (event.defaultPrevented) return;
		if (ctx.isMobile) ctx.setOpenMobile(false);
		else ctx.setOpen(false);
	}}
	class={cn(
		'inline-flex size-10 shrink-0 items-center justify-center rounded-full outline-none',
		'focus-visible:ring-2 focus-visible:ring-ring',
		className
	)}
>
	{@render children?.()}
</button>
