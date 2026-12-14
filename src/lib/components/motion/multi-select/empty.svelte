<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MultiSelectEmptyProps {
		children?: Snippet;
		/** Classes merged onto the empty message. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useMultiSelectContext } from './context.svelte';

	let { children, class: className }: MultiSelectEmptyProps = $props();

	const ctx = useMultiSelectContext('MultiSelectEmpty');
</script>

{#if ctx.visibleCount === 0}
	<div
		role="status"
		class={cn('px-3 py-8 text-center text-sm text-muted-foreground', className)}
	>
		{#if children}
			{@render children()}
		{:else}
			{ctx.t('empty')}
		{/if}
	</div>
{/if}
