<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MultiSelectLabelProps {
		children?: Snippet;
		/** Classes merged onto the label element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../../utils';
	import { MULTI_SELECT_GROUP_KEY } from './context.svelte';

	let { children, class: className }: MultiSelectLabelProps = $props();

	const groupId = getContext<string | null>(MULTI_SELECT_GROUP_KEY);
	const labelClassName = $derived(
		cn(
			'w-full px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground',
			className
		)
	);
</script>

{#if groupId}
	<legend class={labelClassName}>{@render children?.()}</legend>
{:else}
	<div class={labelClassName}>{@render children?.()}</div>
{/if}
