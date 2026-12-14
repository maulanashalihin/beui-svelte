<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageFooterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { MESSAGE_KEY, type MessageContextValue } from './message.svelte';
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: MessageFooterProps = $props();

	const ctx = getContext<MessageContextValue>(MESSAGE_KEY);
	const from = $derived(ctx?.from ?? 'assistant');
</script>

<div
	data-slot="message-footer"
	{...rest}
	class={cn(
		'flex min-h-5 items-center gap-1 text-[11px] text-muted-foreground',
		from === 'user' ? 'justify-end' : 'justify-start',
		className
	)}
>
	{@render children?.()}
</div>
