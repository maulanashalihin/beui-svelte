import { getContext } from 'svelte';
import {
	formatMessage,
	LOCALE_KEY,
	NO_MESSAGES,
	type LocaleContextValue,
	type Messages
} from '../i18n';

/** The provider's locale (for `Intl` number formatting), if any. */
export function useLocale(): { readonly locale: string | undefined } {
	const ctx = getContext<LocaleContextValue>(LOCALE_KEY);
	return {
		get locale() {
			return ctx?.locale;
		}
	};
}

/**
 * Resolves a component's strings: `labels` (via getter), then the provider's
 * messages for `namespace`, then the component's English `defaults`.
 * Numbers passed as values are formatted for the provider's locale.
 * Port of beUI React's `useMessages()`.
 */
export function useMessages<T extends Messages>(
	namespace: string,
	defaults: T,
	getLabels?: () => Partial<T> | undefined
) {
	const ctx = getContext<LocaleContextValue>(LOCALE_KEY);
	return (key: keyof T & string, values?: Record<string, string | number>) => {
		const provided = (ctx?.messages ?? NO_MESSAGES)[namespace];
		const template = getLabels?.()?.[key] ?? provided?.[key] ?? defaults[key];
		return formatMessage(template, values, ctx?.locale);
	};
}
