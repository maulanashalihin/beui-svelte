<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarFooterProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the footer element. */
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
	}: AnimatedSidebarFooterProps = $props();
</script>

<div
	{...rest}
	data-slot="sidebar-footer"
	class={cn(
		'flex shrink-0 flex-col gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
		className
	)}
>
	{@render children?.()}
</div>
