<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageBubbleGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Gap between bubbles. Default: "compact" */
		spacing?: 'compact' | 'default';
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let {
		spacing = 'compact',
		class: className,
		children,
		...rest
	}: MessageBubbleGroupProps = $props();
</script>

<div
	data-slot="message-bubble-group"
	{...rest}
	class={cn(
		'flex w-full flex-col',
		spacing === 'compact' ? 'gap-1.5' : 'gap-3',
		// A bubble that follows one from the same speaker tightens its top
		// corner on that side too, so the run reads as one turn.
		'[&>[data-align=end]+[data-align=end]_[data-slot=message-bubble-content]]:rounded-se-md',
		'[&>[data-align=start]+[data-align=start]_[data-slot=message-bubble-content]]:rounded-ss-md',
		className
	)}
>
	{@render children?.()}
</div>
