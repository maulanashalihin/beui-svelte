<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ComboboxEmptyProps {
		children?: Snippet;
		/** Classes merged onto the empty message. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useComboboxContext } from './context.svelte';

	let { children, class: className }: ComboboxEmptyProps = $props();

	const ctx = useComboboxContext('ComboboxEmpty');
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
