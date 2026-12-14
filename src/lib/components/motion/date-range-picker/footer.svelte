<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerFooterProps {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import Clear from './clear.svelte';
	import Presets from './presets.svelte';
	import Selection from './selection.svelte';

	let { class: className, children }: DateRangePickerFooterProps = $props();
</script>

<div class={cn('mt-2.5 border-t border-border pt-2.5', className)}>
	{#if children !== undefined}
		{@render children()}
	{:else}
		<div class="flex items-center justify-between gap-2">
			<Selection />
			<Clear class="ms-auto" />
		</div>
		<Presets />
	{/if}
</div>
