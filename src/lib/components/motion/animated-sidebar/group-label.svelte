<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarGroupLabelProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the label element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useAnimatedSidebarPanel } from './context.svelte';

	let {
		class: className,
		children,
		...rest
	}: AnimatedSidebarGroupLabelProps = $props();

	const panel = useAnimatedSidebarPanel();
</script>

<div
	{...rest}
	aria-hidden={panel.collapsed || undefined}
	data-slot="sidebar-group-label"
	class={cn(
		'mb-1 h-7 overflow-hidden px-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-opacity',
		panel.collapsed ? 'opacity-0' : 'opacity-100',
		className
	)}
>
	{@render children?.()}
</div>
