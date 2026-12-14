<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export interface MessageTypingProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Screen reader text for the typing dots. Default: "Responding" */
		label?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { messageMessages } from './message.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { label, class: className, ...rest }: MessageTypingProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('message', messageMessages);
</script>

<span data-slot="message-typing" {...rest} class={cn('inline-flex h-5 items-center gap-1', className)}>
	<span class="sr-only">{label ?? t('typing')}</span>
	{#each [0, 1, 2] as index (index)}
		<span
			aria-hidden="true"
			class="message-typing-dot size-1 rounded-full bg-current"
			style="animation-delay: {index * 140}ms; {reduce.current
				? 'opacity: 0.45; animation: none;'
				: ''}"
		></span>
	{/each}
</span>

<style>
	.message-typing-dot {
		animation: beui-message-typing 1.05s cubic-bezier(0.16, 1, 0.3, 1) infinite;
	}
	@keyframes beui-message-typing {
		0%,
		100% {
			opacity: 0.28;
			transform: translateY(0);
		}
		50% {
			opacity: 0.85;
			transform: translateY(-2px);
		}
	}
</style>
