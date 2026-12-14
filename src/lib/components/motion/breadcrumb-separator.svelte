<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface BreadcrumbSeparatorProps
		extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Classes merged onto the separator element. */
		class?: string;
		/** The span element itself, for `bind:element` consumers. */
		element?: HTMLSpanElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { ChevronRight } from 'lucide-svelte';
	import { cn } from '../../utils';

	let {
		class: className,
		element = $bindable(),
		children,
		...rest
	}: BreadcrumbSeparatorProps = $props();
</script>

<span
	bind:this={element}
	{...rest}
	aria-hidden="true"
	data-breadcrumb-separator=""
	class={cn(
		'inline-flex shrink-0 items-center text-muted-foreground/50 [&>svg]:size-3.5 rtl:rotate-180',
		className
	)}
>
	{#if children}
		{@render children()}
	{:else}
		<ChevronRight />
	{/if}
</span>
