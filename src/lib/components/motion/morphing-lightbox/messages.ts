/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
export const imageViewerMessages = {
	label: 'Image gallery',
	open: 'Open {alt}',
	counter: '{current} / {total}',
	close: 'Close viewer',
	previous: 'Previous image',
	next: 'Next image',
	loadError: 'Unable to load this image.',
	zoomIn: 'Zoom in',
	zoomOut: 'Zoom out',
	panHelp:
		'When zoomed in, drag the image to pan, or keep this control focused and use the arrow keys.'
};

export type ImageViewerMessages = typeof imageViewerMessages;

/** The resolved translator the root hands to its parts. */
export type ImageViewerTranslate = (
	key: keyof ImageViewerMessages & string,
	values?: Record<string, string | number>
) => string;
