<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerNextProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the next button. */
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
	}: ImageViewerNextProps = $props();
</script>

<ControlButton action="next" {disabled} {onclick} class={className} {children} {...rest} />
