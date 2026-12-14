<script lang="ts" module>
	export type { ImageViewerProps } from './morphing-lightbox.svelte';
	export { imageViewerMessages } from './morphing-lightbox/messages';
	export type { ImageViewerMessages } from './morphing-lightbox/messages';
	export { useImageViewer } from './morphing-lightbox/context.svelte';
</script>

<script lang="ts">
	import type { MorphingLightboxProps } from './morphing-lightbox.svelte';
	import MorphingLightbox from './morphing-lightbox.svelte';

	let {
		images,
		value = $bindable(),
		defaultValue = null,
		onValueChange,
		label,
		class: className,
		thumbnailClassName,
		renderCaption,
		children,
		labels
	}: MorphingLightboxProps = $props();
</script>

<!-- The registry slug for the morphing lightbox: the same component. -->
<MorphingLightbox
	{images}
	bind:value
	{defaultValue}
	{onValueChange}
	{label}
	class={className}
	{thumbnailClassName}
	{renderCaption}
	{children}
	{labels}
/>
