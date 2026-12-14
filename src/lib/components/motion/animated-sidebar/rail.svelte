<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarRailProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the button element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useAnimatedSidebar, useAnimatedSidebarPanel } from './context.svelte';

	let {
		class: className,
		onclick,
		type = 'button',
		'aria-label': ariaLabelProp,
		children,
		...rest
	}: AnimatedSidebarRailProps = $props();

	const ctx = useAnimatedSidebar();
	const panel = useAnimatedSidebarPanel();
</script>

<button
	{...rest}
	{type}
	data-side={panel.side}
	aria-label={ariaLabelProp ?? ctx.t('toggle')}
	title={ctx.t('toggle')}
	tabindex={-1}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) ctx.toggleSidebar();
	}}
	class={cn(
		'absolute inset-y-0 z-20 hidden w-4 -translate-x-1/2 outline-none md:block',
		'after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-transparent after:transition-colors hover:after:bg-border',
		panel.side === 'right'
			? 'right-0 translate-x-1/2'
			: 'left-full',
		className
	)}
>
	{@render children?.()}
</button>
