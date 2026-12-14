<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerThumbnailProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Id of the image from `images` this thumbnail shows and opens. */
		imageId: string;
		/** Classes merged onto the thumbnail image. */
		imageClassName?: string;
		/** Classes merged onto the thumbnail button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';

	let {
		imageId,
		imageClassName,
		class: className,
		children,
		onclick,
		disabled,
		...rest
	}: ImageViewerThumbnailProps = $props();

	const ctx = useViewerContext('ImageViewerThumbnail');
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const scaleSpring = new Spring(1, pressOpts);
	let pressed = $state(false);

	const image = $derived(ctx.images.find((item) => item.id === imageId));
	$effect(() => {
		if (image === undefined)
			throw new Error(`ImageViewerThumbnail: unknown image id "${imageId}".`);
	});

	let imgEl = $state<HTMLImageElement | null>(null);
	$effect(() => {
		if (imgEl) ctx.thumbnailEls.set(imageId, imgEl);
		return () => {
			if (ctx.thumbnailEls.get(imageId) === imgEl) ctx.thumbnailEls.delete(imageId);
		};
	});

	$effect(() => {
		scaleSpring.target = pressed && !ctx.reduce ? 0.98 : 1;
		if (ctx.reduce) void scaleSpring.set(1, { instant: true });
	});
</script>

{#if image}
	<button
		type="button"
		aria-label={ctx.t('open', { alt: image.alt })}
		disabled={disabled}
		aria-haspopup="dialog"
		aria-expanded={image.id === ctx.value}
		onclick={(event) => {
			onclick?.(event);
			if (!event.defaultPrevented && !disabled) ctx.select(image.id);
		}}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		class={cn(
			'relative overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
			className
		)}
		style="transform: scale({scaleSpring.current});"
		{...rest}
	>
		<img
			bind:this={imgEl}
			src={image.src}
			alt={image.alt}
			width={image.width}
			height={image.height}
			loading="lazy"
			draggable={false}
			class={cn('block h-auto w-full', imageClassName)}
		/>
		{@render children?.()}
	</button>
{/if}
