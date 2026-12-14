<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarGroupContentProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the group content element. */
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
	}: AnimatedSidebarGroupContentProps = $props();
</script>

<div {...rest} data-slot="sidebar-group-content" class={cn('w-full min-w-0', className)}>
	{@render children?.()}
</div>
