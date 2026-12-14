<script lang="ts" module>
	import type { CitationItem } from './citations.svelte';

	export interface CitationStackProps {
		/** Sources whose favicons are stacked. */
		citations: CitationItem[];
		/** Most favicons to show. Default: 3 */
		limit?: number;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import CitationFavicon from './citation-favicon.svelte';
	import { cn } from '../../utils';

	let { citations, limit = 3, class: className }: CitationStackProps = $props();
</script>

<span aria-hidden="true" class={cn('flex -space-x-1.5', className)}>
	{#each citations.slice(0, limit) as citation (citation.id)}
		<CitationFavicon
			url={citation.url}
			icon={citation.icon}
			class="size-6 rounded-full bg-background ring-2 ring-background"
		/>
	{/each}
</span>
