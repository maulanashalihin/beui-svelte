<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { MESSAGE_KEY, type MessageContextValue } from './message.svelte';
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: MessageHeaderProps = $props();

	const ctx = getContext<MessageContextValue>(MESSAGE_KEY);
	const from = $derived(ctx?.from ?? 'assistant');
</script>

<div
	data-slot="message-header"
	{...rest}
	class={cn(
		// No inset: the label lines up with the edge of the bubble or text
		// below it, whichever variant is used.
		'flex items-center gap-1.5 text-[11px] leading-none text-muted-foreground',
		from === 'user' ? 'justify-end' : 'justify-start',
		className
	)}
>
	{@render children?.()}
</div>
