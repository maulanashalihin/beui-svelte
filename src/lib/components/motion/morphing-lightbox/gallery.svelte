<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerGalleryProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Classes merged onto the gallery section. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';

	let {
		class: className,
		'aria-label': ariaLabel,
		children,
		...rest
	}: ImageViewerGalleryProps = $props();

	const ctx = useViewerContext('ImageViewerGallery');
</script>

<section aria-label={ariaLabel ?? ctx.label} {...rest} class={cn('grid w-full grid-cols-2 gap-3 sm:grid-cols-3', className)}>
	{@render children?.()}
</section>
