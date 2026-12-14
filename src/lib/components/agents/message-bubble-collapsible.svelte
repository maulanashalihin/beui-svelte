<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageBubbleCollapsibleProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Whether the full text shows, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the full text shows at first when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the text expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Lines shown while collapsed. Default: 4 */
		collapsedLines?: 2 | 3 | 4 | 5 | 6;
		/** Text of the expand button. Default: "Show more" */
		moreLabel?: string | Snippet;
		/** Text of the collapse button. Default: "Show less" */
		lessLabel?: string | Snippet;
		/** Classes merged onto the clamped text wrapper. */
		contentClass?: string;
		/** Classes merged onto the show more button. */
		triggerClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const LINE_CLAMP_CLASS = {
		2: 'line-clamp-2',
		3: 'line-clamp-3',
		4: 'line-clamp-4',
		5: 'line-clamp-5',
		6: 'line-clamp-6'
	} as const;
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { getContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import {
		MESSAGE_BUBBLE_KEY,
		messageBubbleMessages,
		type MessageBubbleContextValue
	} from './message-bubble.svelte';
	import { SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		collapsedLines = 4,
		moreLabel,
		lessLabel,
		contentClass,
		triggerClass,
		class: className,
		children,
		...rest
	}: MessageBubbleCollapsibleProps = $props();

	const reduce = useReducedMotion();
	const bubbleCtx = getContext<MessageBubbleContextValue>(MESSAGE_BUBBLE_KEY);
	const t = useMessages('messageBubble', messageBubbleMessages, () => bubbleCtx?.labels);

	let internalOpen = $state(untrack(() => defaultOpen));
	const currentOpen = $derived(openProp === undefined ? internalOpen : openProp);
	const contentId = untrack(() => `beui-bubble-collapsible-${Math.random().toString(36).slice(2, 10)}`);

	let contentEl = $state<HTMLDivElement | null>(null);
	// Where the clamped text ended, as a share of the full text: the reveal
	// starts there, so the lines already on screen never blink.
	let clampedHeight = 0;
	// The fade mask, from solid (`solid`%) to clear (`clear`%). Clamped, it
	// softens the last lines; open, it wipes down until the text is all solid.
	const CLAMP_SOLID = 68;
	const WIPE_EDGE = 12;
	const solid = new Tween(untrack(() => (openProp ?? defaultOpen ? 100 : CLAMP_SOLID)), {
		duration: 320,
		easing: easeOut
	});
	const clear = new Tween(untrack(() => (openProp ?? defaultOpen ? 100 + WIPE_EDGE : 100)), {
		duration: 320,
		easing: easeOut
	});

	const rotate = new Spring(untrack(() => (openProp ?? defaultOpen ? 180 : 0)), {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});

	function setOpen(next: boolean) {
		if (next) clampedHeight = contentEl?.offsetHeight ?? 0;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	// Opening shows the whole text at once (no height animation) and wipes the
	// new lines in from the top; closing clamps straight back.
	$effect(() => {
		const isOpen = currentOpen;
		rotate.target = isOpen ? 180 : 0;
		if (reduce.current) void rotate.set(isOpen ? 180 : 0, { instant: true });
		if (!isOpen) {
			void solid.set(CLAMP_SOLID, { duration: 0 });
			void clear.set(100, { duration: 0 });
			return;
		}
		const full = contentEl?.offsetHeight ?? 0;
		const start =
			reduce.current || !full || !clampedHeight
				? 100
				: Math.min(100, (clampedHeight / full) * 100 - WIPE_EDGE);
		void solid.set(start, { duration: 0 });
		void clear.set(start + WIPE_EDGE, { duration: 0 });
		if (start >= 100) return;
		void solid.set(100, { duration: 320, easing: easeOut });
		void clear.set(100 + WIPE_EDGE, { duration: 320, easing: easeOut });
	});
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

<div
	data-slot="message-bubble-collapsible"
	data-state={currentOpen ? 'open' : 'closed'}
	{...rest}
	class={cn('w-full', className)}
>
	<div
		bind:this={contentEl}
		id={contentId}
		style="-webkit-mask-image: linear-gradient(to bottom, #000 {solid.current}%, transparent {clear.current}%); mask-image: linear-gradient(to bottom, #000 {solid.current}%, transparent {clear.current}%);"
		class={cn(!currentOpen && LINE_CLAMP_CLASS[collapsedLines], contentClass)}
	>
		{@render children?.()}
	</div>
	<button
		type="button"
		aria-expanded={currentOpen}
		aria-controls={contentId}
		onclick={() => setOpen(!currentOpen)}
		class={cn(
			'mt-2 inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
			triggerClass
		)}
	>
		<span
			>{#if currentOpen}{#if lessLabel !== undefined}{@render nodeOrText(lessLabel)}{:else}{t(
						'showLess'
					)}{/if}{:else if moreLabel !== undefined}{@render nodeOrText(moreLabel)}{:else}{t(
						'showMore'
					)}{/if}</span
		>
		<span aria-hidden="true" class="flex" style="transform: rotate({rotate.current}deg);">
			<ChevronDown class="size-3.5" />
		</span>
	</button>
</div>
