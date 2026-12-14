<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const breadcrumbMessages = {
		label: 'Breadcrumb',
		showHidden: 'Show hidden paths'
	};

	export type BreadcrumbMessages = typeof breadcrumbMessages;

	export type BreadcrumbTranslate = (
		key: keyof BreadcrumbMessages & string,
		values?: Record<string, string | number>
	) => string;

	export interface BreadcrumbContextValue {
		t: BreadcrumbTranslate;
	}

	export const BREADCRUMB_KEY = 'beui-breadcrumb';

	/**
	 * Presence flag for the list's enter animations: React's
	 * `<AnimatePresence initial={false}>` lets the first render appear without
	 * animating, and only animates paths added or removed afterwards.
	 */
	export interface BreadcrumbListPresence {
		entered: boolean;
	}

	export const BREADCRUMB_LIST_PRESENCE_KEY = 'beui-breadcrumb-list-presence';

export interface BreadcrumbProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Override any built-in string. */
		labels?: Partial<BreadcrumbMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** The nav element itself, for `bind:element` consumers. */
		element?: HTMLElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';

	let {
		labels,
		class: className,
		element = $bindable(),
		children,
		'aria-label': ariaLabel,
		...rest
	}: BreadcrumbProps = $props();

	const t = useMessages('breadcrumb', breadcrumbMessages, () => labels);

	setContext<BreadcrumbContextValue>(BREADCRUMB_KEY, { t });
</script>

<nav bind:this={element} aria-label={ariaLabel ?? t('label')} {...rest} class={cn('min-w-0', className)}>
	{@render children?.()}
</nav>
