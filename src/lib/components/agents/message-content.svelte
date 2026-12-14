<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { MESSAGE_KEY, type MessageContextValue } from './message.svelte';
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: MessageContentProps = $props();

	const ctx = getContext<MessageContextValue>(MESSAGE_KEY);
	const from = $derived(ctx?.from ?? 'assistant');
</script>

<div
	data-slot="message-content"
	{...rest}
	class={cn(
		'flex min-w-0 flex-1 flex-col gap-1.5',
		from === 'user' ? 'items-end' : 'items-start',
		className
	)}
>
	{@render children?.()}
</div>
