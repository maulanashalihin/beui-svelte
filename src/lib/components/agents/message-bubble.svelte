<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type MessageBubbleVariant = 'solid' | 'soft' | 'tint' | 'outline' | 'ghost' | 'danger';
	export type MessageBubbleAlign = 'start' | 'end';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const messageBubbleMessages = {
		showMore: 'Show more',
		showLess: 'Show less'
	};

	export type MessageBubbleMessages = typeof messageBubbleMessages;

	export interface MessageBubbleContextValue {
		align: MessageBubbleAlign;
		animateIn: boolean;
		variant: MessageBubbleVariant;
		labels?: Partial<MessageBubbleMessages>;
	}

	export const MESSAGE_BUBBLE_KEY = 'beui-message-bubble';

	export interface MessageBubbleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Fill and border style of the bubble. Default: "soft" */
		variant?: MessageBubbleVariant;
		/** Defaults to the surrounding Message alignment when omitted. */
		align?: MessageBubbleAlign;
		/** Plays the bubble entrance once when this component mounts. Default: false */
		animateIn?: boolean;
		/** Override any built-in string. */
		labels?: Partial<MessageBubbleMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, setContext, untrack } from 'svelte';
	import { MESSAGE_SIDE_KEY, type MessageSideContextValue } from './message.svelte';
	import { cn } from '../../utils';

	let {
		variant = 'soft',
		align,
		animateIn = false,
		labels,
		class: className,
		children,
		...rest
	}: MessageBubbleProps = $props();

	const sideCtx = getContext<MessageSideContextValue>(MESSAGE_SIDE_KEY);
	const resolvedAlign = $derived<MessageBubbleAlign>(align ?? sideCtx?.side ?? 'start');

	const ctx = $state<MessageBubbleContextValue>(
		untrack(() => ({ align: resolvedAlign, animateIn, variant, labels }))
	);
	$effect(() => {
		ctx.align = resolvedAlign;
		ctx.animateIn = animateIn;
		ctx.variant = variant;
		ctx.labels = labels;
	});
	setContext(MESSAGE_BUBBLE_KEY, ctx);
</script>

<div
	data-slot="message-bubble"
	data-align={resolvedAlign}
	data-variant={variant}
	{...rest}
	class={cn(
		'group/bubble flex w-full flex-col',
		resolvedAlign === 'end' ? 'items-end' : 'items-start',
		className
	)}
>
	{@render children?.()}
</div>
