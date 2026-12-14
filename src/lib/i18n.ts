/**
 * A component's messages. Plain strings with `{name}` placeholders, so a
 * dictionary stays JSON-serializable and can be passed from a server layout.
 * There are no plural forms: write messages that read correctly for any count.
 */
export type Messages = Record<string, string>;

/** A language file: component namespace → any subset of that component's messages. */
export type LocaleMessages = Record<string, Partial<Messages>>;

export interface LocaleContextValue {
	locale?: string;
	messages: LocaleMessages;
}

/** Context key for `LocaleProvider` / `useMessages` / `useLocale`. */
export const LOCALE_KEY = 'beui-locale-messages';

export const NO_MESSAGES: LocaleMessages = {};

/** Without a locale, digits stay plain so server and client render the same text. */
export function formatNumber(value: number, locale?: string) {
	return locale ? new Intl.NumberFormat(locale).format(value) : String(value);
}

/** Fill `{name}` placeholders; numbers go through the locale formatter. */
export function formatMessage(
	template: string,
	values?: Record<string, string | number>,
	locale?: string
) {
	if (!values) return template;
	return template.replace(/\{(\w+)\}/g, (match, name: string) => {
		const value = values[name];
		if (value === undefined) return match;
		return typeof value === 'number' ? formatNumber(value, locale) : value;
	});
}
