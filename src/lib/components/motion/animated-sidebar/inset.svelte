<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarInsetProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Classes merged onto the main element. */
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
	}: AnimatedSidebarInsetProps = $props();
</script>

<main
	{...rest}
	data-slot="sidebar-inset"
	class={cn(
		'relative flex min-h-svh min-w-0 flex-1 flex-col bg-background',
		'md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-2xl md:peer-data-[variant=inset]:shadow-sm',
		className
	)}
>
	{@render children?.()}
</main>
