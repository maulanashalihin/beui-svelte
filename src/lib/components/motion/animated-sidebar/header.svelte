<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarHeaderProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the header element. */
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
	}: AnimatedSidebarHeaderProps = $props();
</script>

<div {...rest} data-slot="sidebar-header" class={cn('flex shrink-0 flex-col gap-2 p-3', className)}>
	{@render children?.()}
</div>
