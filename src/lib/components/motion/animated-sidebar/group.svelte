<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarGroupProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the group element. */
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
	}: AnimatedSidebarGroupProps = $props();
</script>

<div {...rest} data-slot="sidebar-group" class={cn('flex w-full min-w-0 flex-col px-1 py-1.5', className)}>
	{@render children?.()}
</div>
