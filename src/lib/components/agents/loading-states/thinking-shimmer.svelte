<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { LoadingStatesMessages } from './messages';

	export interface ThinkingShimmerProps {
		/** Loading message shown to the user. */
		children?: Snippet;
		/** Seconds taken for one shimmer pass. Default: 1.8 */
		duration?: number;
		/** Override any built-in string. */
		labels?: Partial<LoadingStatesMessages>;
		/** Classes merged onto the shimmering text. */
		class?: string;
	}
</script>

<script lang="ts">
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import TextShimmer from '../../motion/text-shimmer.svelte';
	import { loadingStatesMessages } from './messages';

	let {
		children,
		duration = 1.8,
		labels,
		class: className
	}: ThinkingShimmerProps = $props();

	const t = useMessages('loadingStates', loadingStatesMessages, () => labels);
</script>

<TextShimmer as="span" {duration} class={cn('font-medium', className)}>
	{#if children}
		{@render children()}
	{:else}
		{t('thinking')}
	{/if}
</TextShimmer>
