<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DateRangePickerPresetsProps {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';
	import Preset from './preset.svelte';

	let { class: className, children }: DateRangePickerPresetsProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerPresets');
</script>

{#if children !== undefined || ctx.presets.length > 0}
	<div class={cn('mt-2.5 flex flex-wrap justify-center gap-1.5', className)}>
		{#if children !== undefined}
			{@render children()}
		{:else}
			{#each ctx.presets as preset (preset.label)}
				<Preset value={preset.value} label={preset.label}>
					{preset.label}
				</Preset>
			{/each}
		{/if}
	</div>
{/if}
