<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export type ColorPickerSwatchProps = Omit<HTMLAttributes<HTMLSpanElement>, 'class'> & {
		/** Classes merged onto the root element. */
		class?: string;
	};

	const CHECKERBOARD =
		'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 8px 8px';
</script>

<script lang="ts">
	import { useColorPickerContext } from './root.svelte';
	import { cn } from '../../../utils';

	let { class: className, style, ...rest }: ColorPickerSwatchProps = $props();

	const ctx = useColorPickerContext('ColorPickerSwatch');
</script>

<span
	{...rest}
	aria-hidden="true"
	class={cn('relative block size-9 shrink-0 overflow-hidden rounded-full', className)}
	style="{style ? `${style}; ` : ''}background: {CHECKERBOARD};"
>
	<span
		class="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] transition-colors duration-150"
		style="background-color: {ctx.hex};"
	></span>
</span>
