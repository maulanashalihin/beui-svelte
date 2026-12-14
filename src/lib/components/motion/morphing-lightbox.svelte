<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ImageViewerMessages } from './morphing-lightbox/messages';

	export { imageViewerMessages } from './morphing-lightbox/messages';
	export type { ImageViewerMessages };
	export { useImageViewer } from './morphing-lightbox/context.svelte';

	export interface LightboxImage {
		/** Unique key, used as the open value. Ids must not repeat. */
		id: string;
		/** Image URL for the thumbnail and the open view. */
		src: string;
		/** Alt text, also the caption and open label fallback. */
		alt: string;
		/** Intrinsic dimensions preserve aspect ratio through the thumbnail morph. */
		width: number;
		/** Intrinsic height in px; must be positive, like `width`. */
		height: number;
		/** Text under the open image. Default: the `alt` text */
		caption?: string;
	}

	export interface MorphingLightboxProps {
		/** Images in the gallery. Each needs a unique `id` and positive dimensions. */
		images: LightboxImage[];
		/** Id of the open image, or null when closed (`bind:value`). */
		value?: string | null;
		/** Id of the image open at first when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the image id when one opens or changes, and null on close. */
		onValueChange?: (id: string | null) => void;
		/** Accessible name for the gallery and the viewer dialog. Default: "Image gallery" */
		label?: string;
		/** Classes merged onto the default thumbnail grid. */
		class?: string;
		/** Classes merged onto each default thumbnail button. */
		thumbnailClassName?: string;
		/** Renders the caption for the open image. Defaults to its `caption` or `alt`. */
		renderCaption?: Snippet<[LightboxImage]>;
		/** Compose gallery and viewer parts instead of the default layout. */
		children?: Snippet;
		/** Override any built-in string. */
		labels?: Partial<ImageViewerMessages>;
	}

	export type ImageViewerImage = LightboxImage;
	export type ImageViewerProps = MorphingLightboxProps;
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { VIEWER_KEY, type ViewerContextValue } from './morphing-lightbox/context.svelte';
	import { imageViewerMessages as imageViewerDefaults } from './morphing-lightbox/messages';
	import ImageViewerContent from './morphing-lightbox/content.svelte';
	import ImageViewerGallery from './morphing-lightbox/gallery.svelte';
	import ImageViewerThumbnail from './morphing-lightbox/thumbnail.svelte';

	let {
		images,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		label: labelProp,
		class: className,
		thumbnailClassName,
		renderCaption,
		children,
		labels
	}: MorphingLightboxProps = $props();

	const t = useMessages('imageViewer', imageViewerDefaults, () => labels);
	const label = $derived(labelProp ?? t('label'));
	const reduceHook = useReducedMotion();
	const groupId = untrack(() => `beui-image-viewer-${Math.random().toString(36).slice(2, 10)}`);

	let internalValue = $state<string | null>(untrack(() => defaultValue));
	const value = $derived(valueProp === undefined ? internalValue : valueProp);
	const index = $derived(images.findIndex((image) => image.id === value));
	const image = $derived(images[index]);

	function validate(list: LightboxImage[]) {
		if (new Set(list.map((item) => item.id)).size !== list.length)
			throw new Error('ImageViewer requires unique image ids.');
		if (
			list.some(
				(item) =>
					!Number.isFinite(item.width) ||
					!Number.isFinite(item.height) ||
					item.width <= 0 ||
					item.height <= 0
			)
		)
			throw new Error('ImageViewer requires positive image dimensions.');
	}
	validate(untrack(() => images));
	$effect(() => {
		validate(images);
	});

	function select(id: string | null) {
		if (valueProp === undefined) internalValue = id;
		else valueProp = id;
		onValueChange?.(id);
	}

	// Drop removed identities instead of letting a re-added image reopen a session.
	$effect(() => {
		if (valueProp === undefined && internalValue !== null && index < 0)
			internalValue = null;
	});

	function move(direction: -1 | 1) {
		const next = images[index + direction];
		if (image && next) select(next.id);
	}

	const thumbnailEls = new Map<string, HTMLImageElement>();
	const ctx = $state<ViewerContextValue>(
		untrack(() => ({
			images,
			value: valueProp === undefined ? internalValue : valueProp,
			image: images.find((entry) => entry.id === (valueProp === undefined ? internalValue : valueProp)),
			index: images.findIndex(
				(entry) => entry.id === (valueProp === undefined ? internalValue : valueProp)
			),
			label: labelProp ?? t('label'),
			t: (key, values) => t(key, values),
			groupId,
			reduce: reduceHook.current,
			renderCaption,
			select,
			move,
			thumbnailEls
		}))
	);
	$effect(() => {
		ctx.images = images;
		ctx.value = value;
		ctx.image = image;
		ctx.index = index;
		ctx.label = label;
		ctx.reduce = reduceHook.current;
		ctx.renderCaption = renderCaption;
	});
	setContext(VIEWER_KEY, ctx);
</script>

{#if children === undefined}
	<ImageViewerGallery class={className}>
		{#each images as item (item.id)}
			<ImageViewerThumbnail imageId={item.id} class={thumbnailClassName} />
		{/each}
	</ImageViewerGallery>
	<ImageViewerContent />
{:else}
	{@render children?.()}
{/if}
