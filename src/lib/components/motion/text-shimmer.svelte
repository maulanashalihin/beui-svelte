<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface TextShimmerProps {
		/** Element to render the text as. Default: "span" */
		as?: string;
		/** Length of one shimmer sweep (s). Default: 2.5 */
		duration?: number;
		/** Classes merged onto the text element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import {
		TEXT_SHIMMER_CLASS_NAME,
		TEXT_SHIMMER_KEYFRAMES,
		textShimmerStyle
	} from '../../text-shimmer';
	import { cn } from '../../utils';

	let { as = 'span', duration = 2.5, class: className, children }: TextShimmerProps = $props();
</script>

{@html `<style>${TEXT_SHIMMER_KEYFRAMES}</style>`}
<svelte:element
	this={as}
	style="animation: {textShimmerStyle(duration).animation};"
	class={cn('inline-block', TEXT_SHIMMER_CLASS_NAME, className)}
>
	{@render children?.()}
</svelte:element>
