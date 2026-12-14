<script lang="ts" module>
	import type { HTMLImgAttributes } from 'svelte/elements';

	export interface AspectRatioImageProps extends Omit<HTMLImgAttributes, 'width' | 'height'> {
		/** Describes the image for screen readers. Pass "" when it is decorative. */
		alt: string;
		/** Intrinsic width in pixels, used to reserve the image's cover crop. */
		width: number;
		/** Intrinsic height in pixels. Keep these dimensions accurate for the source. */
		height: number;
	}
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { cn } from '../../utils';
	import { ASPECT_RATIO_KEY, type AspectRatioContextValue } from './aspect-ratio.svelte';

	let {
		width,
		height,
		class: className,
		style,
		draggable = false,
		alt,
		...rest
	}: AspectRatioImageProps = $props();

	const context = getContext<AspectRatioContextValue>(ASPECT_RATIO_KEY);
	if (!context) throw new Error('AspectRatioImage must be inside AspectRatio.');
	untrack(() => {
		if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
			throw new RangeError(
				'AspectRatioImage: width and height must be finite, positive numbers.'
			);
		}
	});
	const fillWidth = $derived(context.ratio >= width / height);
</script>

<div class="absolute inset-0 grid grid-cols-1 grid-rows-1 place-items-center">
	<!--
		The image box keeps its intrinsic ratio at both endpoints. Its layout
		projection therefore scales uniformly while the frame reshapes.
	-->
	<img
		{width}
		{height}
		{draggable}
		{alt}
		class={cn('col-start-1 row-start-1 block max-w-none', className)}
		style="{style ? `${style};` : ''} width: {fillWidth ? '100%' : 'auto'}; height: {fillWidth
			? 'auto'
			: '100%'};"
		{...rest}
	/>
</div>
