<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerPreviousProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the previous button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import ControlButton from './control-button.svelte';

	let {
		class: className,
		children,
		disabled,
		onclick,
		...rest
	}: ImageViewerPreviousProps = $props();
</script>

<ControlButton action="previous" {disabled} {onclick} class={className} {children} {...rest} />
