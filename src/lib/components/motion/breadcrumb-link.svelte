<script lang="ts" module>
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** Props a `render` snippet spreads onto a router link of its own. */
	export type BreadcrumbLinkRenderProps = Omit<HTMLAnchorAttributes, 'class'> & {
		/** Classes merged onto the link element. */
		class: string;
	};

	export interface BreadcrumbLinkProps extends Omit<HTMLAnchorAttributes, 'class'> {
		/**
		 * Render snippet receiving the merged link props, for spreading onto a
		 * router's Link (its children go inside the snippet's own element).
		 * React takes a render function returning an element; a snippet is the
		 * Svelte shape of the same seam.
		 */
		render?: Snippet<[BreadcrumbLinkRenderProps]>;
		/** Classes merged onto the link element. */
		class?: string;
		/** The anchor element itself, for `bind:element` consumers. */
		element?: HTMLAnchorElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let {
		class: className,
		render,
		element = $bindable(),
		children,
		...rest
	}: BreadcrumbLinkProps = $props();

	const mergedClass = $derived(
		cn(
			'inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&>svg]:size-3.5 [&>svg]:shrink-0',
			className
		)
	);
	const linkProps = $derived({ ...rest, class: mergedClass });
</script>

{#if render}
	{@render render(linkProps)}
{:else}
	<a bind:this={element} {...rest} class={mergedClass}>
		{@render children?.()}
	</a>
{/if}
