<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuItemProps
		extends Omit<HTMLAttributes<HTMLLIElement>, 'class'> {
		/** Classes merged onto the item element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let {
		class: className,
		children,
		...rest
	}: AnimatedSidebarMenuItemProps = $props();
</script>

<li {...rest} data-slot="sidebar-menu-item" class={cn('relative', className)}>
	{@render children?.()}
</li>
