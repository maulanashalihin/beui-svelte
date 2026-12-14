<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerCloseProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the close button. */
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
	}: ImageViewerCloseProps = $props();
</script>

<ControlButton action="close" {disabled} {onclick} class={className} {children} {...rest} />
