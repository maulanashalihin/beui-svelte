/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const colorPickerMessages = {
	dialog: 'Color picker',
	area: 'Saturation and brightness',
	areaRole: '2D slider',
	areaValue: 'Saturation {saturation}%, brightness {brightness}%',
	hue: 'Hue',
	hueValue: '{value} degrees',
	opacity: 'Opacity',
	opacityValue: '{value}%',
	hex: 'Hex color',
	saturation: 'Saturation',
	lightness: 'Lightness',
	red: 'Red',
	green: 'Green',
	blue: 'Blue',
	opacityPercent: 'Opacity percent',
	eyeDropper: 'Pick a color from the screen'
};

export type ColorPickerMessages = typeof colorPickerMessages;

/** The resolved translator the root hands to its parts. */
export type ColorPickerTranslate = (
	key: keyof ColorPickerMessages & string,
	values?: Record<string, string | number>
) => string;
