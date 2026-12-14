// Shared state for the image viewer family. Port of beUI React's
// `morphing-lightbox.tsx` context: the root owns the open image, navigation
// and the thumbnail elements the viewer frame morphs from; the content part
// re-provides a snapshot context while the exit plays.

import { getContext } from 'svelte';
import type { Snippet } from 'svelte';
import type { LightboxImage } from '../morphing-lightbox.svelte';
import type { ImageViewerTranslate } from './messages';

export interface ViewerContextValue {
	/** Images in the gallery. */
	images: LightboxImage[];
	/** Id of the open image, or null when closed. */
	value: string | null;
	/** The open image, when one is open. */
	image: LightboxImage | undefined;
	/** Index of the open image, or -1 when closed. */
	index: number;
	/** Accessible name for the gallery and the viewer dialog. */
	label: string;
	/** Resolves a message key in the provider's locale. */
	t: ImageViewerTranslate;
	/** Shared-layout group id for thumbnail morphs. */
	groupId: string;
	/** Whether reduced motion is active. */
	reduce: boolean;
	/** Caption snippet for the open image, when the consumer supplied one. */
	renderCaption?: Snippet<[LightboxImage]>;
	/** Opens an image by id, or closes with null. */
	select: (id: string | null) => void;
	/** Moves to the previous or next image. */
	move: (direction: -1 | 1) => void;
	/** Thumbnail image elements by id, for the frame morph. */
	thumbnailEls: Map<string, HTMLImageElement>;
}

export const VIEWER_KEY = 'beui-morphing-lightbox';

export function useViewerContext(part: string): ViewerContextValue {
	const ctx = getContext<ViewerContextValue>(VIEWER_KEY);
	if (!ctx) throw new Error(`${part} must be used within <ImageViewer>.`);
	return ctx;
}

/** Shared selection and navigation for custom gallery and viewer controls. */
export function useImageViewer() {
	const ctx = useViewerContext('useImageViewer');
	return {
		get images() {
			return ctx.images;
		},
		get value() {
			return ctx.value;
		},
		get image() {
			return ctx.image;
		},
		get index() {
			return ctx.index;
		},
		get hasPrevious() {
			return ctx.index > 0;
		},
		get hasNext() {
			return ctx.index >= 0 && ctx.index < ctx.images.length - 1;
		},
		select: ctx.select,
		close: () => ctx.select(null),
		previous: () => ctx.move(-1),
		next: () => ctx.move(1)
	};
}
