import { useMessages } from '../../../hooks/use-messages.svelte';

export interface NotFoundProps {
	/** Classes merged onto the root element. */
	class?: string;
	/** The big status code. */
	code?: string;
	/** Heading under the status code. Default: "Page not found" */
	title?: string;
	/** Supporting line under the heading. */
	description?: string;
	/** Link for the primary button. Default: "/" */
	homeHref?: string;
	/** Text of the primary button. Default: "Back home" */
	homeLabel?: string;
	/** Link for the secondary button. Default: "/components/motion" */
	browseHref?: string;
	/** Text of the secondary button. Default: "Browse components" */
	browseLabel?: string;
	/** Override any built-in string. Explicit `title`, `description`, `homeLabel` and `browseLabel` props still win. */
	labels?: Partial<NotFoundMessages>;
}

export const NOT_FOUND_DEFAULTS = {
	code: '404',
	homeHref: '/',
	browseHref: '/components/motion'
} as const;

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const notFoundMessages = {
	title: 'Page not found',
	description: 'The page you are looking for moved, vanished, or never existed.',
	homeLabel: 'Back home',
	browseLabel: 'Browse components',
	stackedCaption: 'out of the deck',
	terminalError: 'cd: no such file or directory: /page'
};

export type NotFoundMessages = typeof notFoundMessages;

/** Resolves a variant's strings: explicit props, then `labels`, the provider and English. */
export function useNotFoundMessages(
	getLabels?: () => Partial<NotFoundMessages> | undefined
) {
	return useMessages('notFound', notFoundMessages, getLabels);
}
