<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Gap between messages: 6 px for "compact", 16 px for "default". Default: "compact" */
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
	}: MessageGroupProps = $props();
</script>

<div
	data-slot="message-group"
	{...rest}
	class={cn(
		'flex w-full flex-col',
		spacing === 'compact' ? 'gap-1.5' : 'gap-4',
		// A message that follows one from the same speaker tightens its
		// bubble's top corner on that side, so the run reads as one turn.
		'[&>[data-from=user]+[data-from=user]_[data-slot=message-bubble-content]]:rounded-se-md',
		'[&>[data-from=assistant]+[data-from=assistant]_[data-slot=message-bubble-content]]:rounded-ss-md',
		className
	)}
>
	{@render children?.()}
</div>
