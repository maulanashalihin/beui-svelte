<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface BreadcrumbPageProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Classes merged onto the page element. */
		class?: string;
		/** The span element itself, for `bind:element` consumers. */
		element?: HTMLSpanElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let {
		class: className,
		element = $bindable(),
		children,
		...rest
	}: BreadcrumbPageProps = $props();
</script>

<span
	bind:this={element}
	{...rest}
	aria-current="page"
	class={cn(
		'relative isolate inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-full px-3 font-medium text-foreground [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-3.5 [&>svg]:shrink-0',
		className
	)}
>
	{@render children?.()}
</span>
