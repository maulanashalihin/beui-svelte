<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarContentProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the content element. */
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
	}: AnimatedSidebarContentProps = $props();
</script>

<div
	{...rest}
	data-slot="sidebar-content"
	class={cn(
		'flex min-h-0 flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto overscroll-contain px-2 py-2',
		className
	)}
>
	{@render children?.()}
</div>
