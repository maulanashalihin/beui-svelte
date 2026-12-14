<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerCaptionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the caption element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';

	let {
		class: className,
		children,
		...rest
	}: ImageViewerCaptionProps = $props();

	const ctx = useViewerContext('ImageViewerCaption');
</script>

<div
	aria-live="polite"
	data-lightbox-content=""
	{...rest}
	class={cn('min-w-0 text-center text-sm', className)}
>
	{#if children}
		{@render children()}
	{:else if ctx.image}
		{#if ctx.renderCaption}
			{@render ctx.renderCaption(ctx.image)}
		{:else}
			{ctx.image.caption ?? ctx.image.alt}
		{/if}
	{/if}
</div>
