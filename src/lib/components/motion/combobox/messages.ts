/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
export const comboboxMessages = {
	valuePlaceholder: 'Select an option',
	inputLabel: 'Search options',
	inputPlaceholder: 'Search…',
	listLabel: 'Options',
	empty: 'No options found.'
};

export type ComboboxMessages = typeof comboboxMessages;

/** The resolved translator the root hands to its parts. */
export type ComboboxTranslate = (
	key: keyof ComboboxMessages & string,
	values?: Record<string, string | number>
) => string;
