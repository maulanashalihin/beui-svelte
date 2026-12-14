<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type MessageFrom = 'user' | 'assistant';
	export type MessageSide = 'start' | 'end';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const messageMessages = {
		user: 'user message',
		assistant: 'assistant message',
		typing: 'Responding'
	};

	export type MessageMessages = typeof messageMessages;

	export interface MessageContextValue {
		from: MessageFrom;
	}

	export interface MessageSideContextValue {
		side: MessageSide;
	}

	export const MESSAGE_KEY = 'beui-message';
	export const MESSAGE_SIDE_KEY = 'beui-message-side';

	export interface MessageProps extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'style'> {
		/** Who sent it; "user" rows align to the end, "assistant" rows to the start. */
		from: MessageFrom;
		/** Plays a trailing-edge pop-up once when this message row mounts. Default: false */
		animateIn?: boolean;
		/** Inline style string merged onto the root element. */
		style?: string;
		/** Override any built-in string. */
		labels?: Partial<MessageMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		from,
		animateIn = false,
		labels,
		class: className,
		style,
		children,
		'aria-label': ariaLabelProp,
		...rest
	}: MessageProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('message', messageMessages, () => labels);

	// A sent row rises from the live edge without changing measured layout:
	// one restrained spring pop (mass folded in, per ease.ts).
	const pop = new Spring(untrack(() => (animateIn && !reduce.current ? 0 : 1)), {
		stiffness: 480 / 0.62,
		damping: 32 / 0.62
	});

	$effect(() => {
		if (animateIn && !reduce.current) pop.target = 1;
		else void pop.set(1, { instant: true });
	});

	const side = $derived<MessageSide>(from === 'user' ? 'end' : 'start');

	const ctx = $state<MessageContextValue>(untrack(() => ({ from })));
	const sideCtx = $state<MessageSideContextValue>(untrack(() => ({ side })));
	$effect(() => {
		ctx.from = from;
		sideCtx.side = side;
	});
	setContext(MESSAGE_KEY, ctx);
	setContext(MESSAGE_SIDE_KEY, sideCtx);

	const origin = $derived(from === 'user' ? '100% 100%' : '0% 100%');
</script>

<article
	data-slot="message"
	data-from={from}
	aria-label={ariaLabelProp ?? t(from)}
	{...rest}
	class={cn(
		'group/message flex w-full items-start gap-2',
		from === 'user' ? 'flex-row-reverse' : 'flex-row',
		className
	)}
	style={`transform-origin: ${origin}; opacity: ${pop.current}; transform: translateY(${8 * (1 - pop.current)}px) scale(${0.95 + 0.05 * pop.current}); ${style ?? ''}`}
>
	{@render children?.()}
</article>
