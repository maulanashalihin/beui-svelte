<script lang="ts" module>
	export const citationsMessages = {
		title: 'Sources',
		viewCitation: 'View citation {index}'
	};

	export type CitationsMessages = typeof citationsMessages;

	export interface CitationProps {
		/** Id of the `CitationItem` this marker links to. */
		citationId: string;
		/** Number shown on the marker. */
		index: number;
		/** Must match the related Citations idPrefix. */
		idPrefix: string;
		/**
		 * Accessible name for the marker. Defaults to `View citation {index}`. Include
		 * the index so voice control users can say the number they see.
		 */
		label?: string;
		/** Classes merged onto the marker link. */
		class?: string;
	}

	export function citationTargetId(prefix: string, citationId: string) {
		return `${prefix}-${citationId.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
	}
</script>

<script lang="ts">
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';

	let { citationId, index, idPrefix, label, class: className }: CitationProps = $props();

	const t = useMessages('citations', citationsMessages);
</script>

<a
	href="#{citationTargetId(idPrefix, citationId)}"
	aria-label={label ?? t('viewCitation', { index })}
	class={cn(
		// A foreground tint, not bg-muted: muted is the bubble colour, so a
		// muted marker would vanish inside a soft bubble.
		'mx-0.5 inline-flex min-w-4 -translate-y-0.5 items-center justify-center rounded-full bg-foreground/[0.07] px-1 py-0.5 text-[11px] leading-none font-medium text-muted-foreground no-underline transition-colors outline-none hover:bg-foreground/[0.12] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
		className
	)}
>
	{index}
</a>
