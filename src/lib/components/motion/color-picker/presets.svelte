<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ColorPickerPresetsProps {
		/** Classes merged onto the root element. */
		class?: string;
		/** Accessible name for the preset row. */
		'aria-label'?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';

	let {
		class: className,
		'aria-label': ariaLabel,
		children
	}: ColorPickerPresetsProps = $props();

	// Kept for the context check (and any future layout grouping): presets must
	// live inside a ColorPicker.
	useColorPickerContext('ColorPickerPresets');
</script>

<div aria-label={ariaLabel} class={cn('flex flex-wrap gap-2', className)}>
	{@render children?.()}
</div>
