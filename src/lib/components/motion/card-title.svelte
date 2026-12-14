<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CardTitleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Heading level, when the card starts a section. Default: "div" */
		as?: 'div' | 'h2' | 'h3' | 'h4';
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { as = 'div', class: className, children, ...rest }: CardTitleProps = $props();
</script>

<svelte:element
	this={as}
	data-slot="card-title"
	class={cn('text-base leading-snug font-medium text-foreground', className)}
	{...rest}
>
	{@render children?.()}
</svelte:element>
