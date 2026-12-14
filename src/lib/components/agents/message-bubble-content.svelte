<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageBubbleContentProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/**
		 * Renders the content as a link with the bubble styling (React's `render`
		 * element, which Svelte snippets cannot clone onto). Omit for a plain div.
		 */
		href?: string;
		/** Classes merged onto the content element. */
		class?: string;
		children?: Snippet;
	}

</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import {
		MESSAGE_BUBBLE_KEY,
		type MessageBubbleAlign as BubbleAlign,
		type MessageBubbleContextValue,
		type MessageBubbleVariant as BubbleVariant
	} from './message-bubble.svelte';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		href,
		class: className,
		children,
		...rest
	}: MessageBubbleContentProps = $props();

	function bubbleContentClass(
		variant: BubbleVariant,
		align: BubbleAlign,
		interactive: boolean
	) {
		return cn(
			'relative z-0 min-w-9 max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 text-foreground',
			// The corner by the speaker is tighter, so a bubble points at who said it.
			align === 'end' ? 'rounded-ee-md' : 'rounded-es-md',
			'[&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-background/60 [&_pre]:p-3 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5',
			variant === 'solid' &&
				'text-primary-foreground [&_code]:bg-primary-foreground/15 [&_pre]:bg-primary-foreground/15',
			variant === 'ghost' && 'w-full max-w-none rounded-none px-0 py-0',
			variant === 'danger' && 'text-destructive',
			interactive &&
				'cursor-pointer text-left outline-none transition-[background-color,color,transform] duration-150 hover:brightness-[0.98] focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]'
		);
	}

	function bubbleSurfaceClass(variant: BubbleVariant, align: BubbleAlign) {
		return cn(
			'pointer-events-none absolute inset-0 -z-10 rounded-[inherit]',
			align === 'end' ? 'origin-bottom-right' : 'origin-bottom-left',
			variant === 'solid' && 'bg-primary',
			variant === 'soft' && 'bg-muted',
			variant === 'tint' && 'bg-muted',
			variant === 'outline' && 'border border-border/70 bg-background',
			variant === 'danger' && 'bg-destructive/10'
		);
	}

	const reduce = useReducedMotion();
	const ctx = getContext<MessageBubbleContextValue>(MESSAGE_BUBBLE_KEY);
	const align = $derived(ctx?.align ?? 'start');
	const variant = $derived(ctx?.variant ?? 'soft');
	const animateIn = $derived(ctx?.animateIn ?? true);
	const interactive = $derived(href !== undefined);
	const classes = $derived(cn(bubbleContentClass(variant, align, interactive), className));

	// The surface pops in once, then always matches its text: a surface that
	// springs after its content leaves streamed lines and expanded text
	// hanging outside the bubble. BUBBLE_POP spring, mass folded in.
	const surfaceScale = new Spring(untrack(() => (ctx?.animateIn && !reduce.current ? 0.92 : 1)), {
		stiffness: 520 / 0.52,
		damping: 27 / 0.52
	});
	const surfaceOpacity = new Tween(untrack(() => (ctx?.animateIn && !reduce.current ? 0 : 1)), {
		duration: 120,
		easing: easeOut
	});
	const contentOpacity = new Tween(untrack(() => (ctx?.animateIn ? 0 : 1)), {
		duration: 120,
		easing: easeOut
	});

	$effect(() => {
		const play = animateIn;
		if (play && !reduce.current) {
			surfaceScale.target = 1;
			void surfaceOpacity.set(1, { duration: 120, easing: easeOut });
			void contentOpacity.set(1, { duration: 120, delay: 40, easing: easeOut });
		} else if (play) {
			void surfaceScale.set(1, { instant: true });
			void surfaceOpacity.set(1, { duration: 0 });
			void contentOpacity.set(1, { duration: 120, easing: easeOut });
		} else {
			void surfaceScale.set(1, { instant: true });
			void surfaceOpacity.set(1, { duration: 0 });
			void contentOpacity.set(1, { duration: 0 });
		}
	});
</script>

{#snippet composed()}
	{#if variant !== 'ghost'}
		<span
			aria-hidden="true"
			class={bubbleSurfaceClass(variant, align)}
			style="opacity: {surfaceOpacity.current}; transform: scale({surfaceScale.current});"
		></span>
	{/if}
	<div class="relative" style="opacity: {contentOpacity.current};">
		{@render children?.()}
	</div>
{/snippet}

{#if href !== undefined}
	<a {href} data-slot="message-bubble-content" class={classes}>
		{@render composed()}
	</a>
{:else}
	<div data-slot="message-bubble-content" class={classes} {...rest}>
		{@render composed()}
	</div>
{/if}
