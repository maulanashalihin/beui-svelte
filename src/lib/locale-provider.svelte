<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { LocaleMessages } from './i18n';

	export interface LocaleProviderProps {
		/** BCP 47 tag, e.g. `de`, `pt-BR`. Drives `Intl` number formatting. */
		locale: string;
		/**
		 * Component namespace → translated strings. Missing keys fall back to English.
		 * Pass a stable object (a module constant or imported JSON).
		 */
		messages?: LocaleMessages;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, setContext } from 'svelte';
	import { LOCALE_KEY, NO_MESSAGES, type LocaleContextValue } from './i18n';

	let { locale, messages = NO_MESSAGES, children }: LocaleProviderProps = $props();

	const parent = getContext<LocaleContextValue>(LOCALE_KEY);
	const value = $state<LocaleContextValue>({
		locale: parent?.locale,
		messages: parent?.messages ?? NO_MESSAGES
	});

	$effect(() => {
		value.locale = locale;
		value.messages = messages;
	});

	setContext(LOCALE_KEY, value);
</script>

{@render children?.()}
