<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const notificationStackMessages = {
		collapsedLabel: 'Notifications',
		expandedLabel: 'View all',
		emptyLabel: 'All caught up',
		collapsedAria: 'Notifications: {count}. Expand notifications.',
		expandedAria: 'Notifications: {count}. {label}.'
	};

	export type NotificationStackMessages = typeof notificationStackMessages;

	export type NotificationStackItem = {
		/** Unique key for the notification. */
		id: string;
		/** Heading text on the card. */
		title: string | Snippet;
		/** Smaller text under the title. Omitted when not set. */
		description?: string | Snippet;
		/** Content at the card's top right, such as a timestamp. */
		trailing?: string | Snippet;
	};

	export type NotificationStackClassNames = {
		/** Classes for the grid that holds the cards. */
		stack?: string;
		/** Classes for each notification card. */
		card?: string;
		/** Classes for the text column inside each card. */
		content?: string;
		/** Classes for each card's title. */
		title?: string;
		/** Classes for each card's description. */
		description?: string;
		/** Classes for each card's trailing content. */
		trailing?: string;
		/** Classes for the row under the cards with the count and label. */
		footer?: string;
		/** Classes for the round badge showing the notification count. */
		count?: string;
	};

	export interface NotificationStackProps {
		/** Notifications to show, newest first. The first one sits on top. */
		items: NotificationStackItem[];
		/** Whether the stack is fanned out (`bind:expanded` for controlled use). */
		expanded?: boolean;
		/** Whether the stack starts fanned out when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the stack expands or collapses. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Called when the expanded stack is clicked, instead of collapsing it. */
		onViewAll?: () => void;
		/** Most cards shown in the stack, at least 1. Default: 3 */
		maxVisible?: number;
		/** Footer text while collapsed. Default: "Notifications" */
		collapsedLabel?: string;
		/** Footer text while expanded. Default: "View all" */
		expandedLabel?: string;
		/** Text shown when `items` is empty. Default: "All caught up" */
		emptyLabel?: string;
		/** Override any built-in string. `{count}` and `{label}` fill the stack's accessible names. */
		labels?: Partial<NotificationStackMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for inner parts: stack, card, content, title, description, trailing, footer, count. */
		classNames?: NotificationStackClassNames;
	}

	const STACK_PEEK = 8;
	const STACK_INSET = 12;
	const STACK_GAP = 4;
	const EXPAND_MS = 320;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { ArrowUpRight, BellOff } from 'lucide-svelte';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { createHoverGesture } from '../../hooks/use-hover-gesture';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { createTapGesture } from '../../hooks/use-tap-gesture';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	let {
		items,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		onViewAll,
		maxVisible = 3,
		collapsedLabel: collapsedLabelProp,
		expandedLabel: expandedLabelProp,
		emptyLabel: emptyLabelProp,
		labels,
		class: className,
		classNames
	}: NotificationStackProps = $props();

	const t = useMessages('notificationStack', notificationStackMessages, () => labels);
	const reduce = useReducedMotion();

	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(expandedProp === undefined ? internalExpanded : expandedProp);

	function setExpanded(next: boolean) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	let hasFocus = false;
	let rootEl = $state<HTMLButtonElement | null>(null);
	const hover = createHoverGesture();
	// What the last gesture on the stack was, and whether it was already
	// expanded when that gesture started. A click reports neither.
	const tap = createTapGesture<boolean>();
	// Set by the tap that expands the stack, and the reason the outside-tap
	// dismisser exists at all - a hovering pointer has its own way out.
	let tapExpanded = $state(false);

	function collapse() {
		tapExpanded = false;
		setExpanded(false);
	}

	// A pointer leaving the stack is what collapses it, and a finger never
	// leaves: without this the stack stays open for good once tapped, and when
	// `onViewAll` is set the next tap follows the link instead of closing. The
	// tap that lands somewhere else stands in for the pointer leaving, and it is
	// consumed rather than passed through - the expanded stack covers the page,
	// so the tap that dismisses it is aimed at nothing else.
	useDismiss({
		open: () => tapExpanded && isExpanded,
		onDismiss: () => collapse(),
		layerEl: () => rootEl,
		behavior: 'consume'
	});

	const visibleItems = $derived(items.slice(0, Math.max(1, maxVisible)));
	const primaryItem = $derived(visibleItems[0]);
	const collapsedLabel = $derived(collapsedLabelProp ?? t('collapsedLabel'));
	const expandedLabel = $derived(expandedLabelProp ?? t('expandedLabel'));
	const emptyLabel = $derived(emptyLabelProp ?? t('emptyLabel'));

	// One expand progress drives card travel and the stack height; the footer
	// follows in flow. Measured card heights give the expanded offsets.
	const expandTween = new Tween(untrack(() => (expandedProp ?? internalExpanded) ? 1 : 0), {
		duration: EXPAND_MS,
		easing: easeOut
	});
	$effect(() => {
		void expandTween.set(isExpanded ? 1 : 0, {
			duration: reduce.current ? 0 : EXPAND_MS,
			easing: easeOut
		});
	});
	const expandP = $derived(Math.min(1, Math.max(0, expandTween.current)));

	let cardHeights = $state<Record<string, number>>({});

	function measureCard(node: HTMLElement, id: string) {
		const update = () => {
			const height = node.offsetHeight;
			if (height > 0 && cardHeights[id] !== height) {
				cardHeights = { ...cardHeights, [id]: height };
			}
		};
		update();
		const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
		observer?.observe(node);
		return {
			update(newId: string) {
				id = newId;
				update();
			},
			destroy() {
				observer?.disconnect();
			}
		};
	}

	const fallbackHeight = $derived(primaryItem ? (cardHeights[primaryItem.id] ?? 0) : 0);
	const expandedTotal = $derived(
		visibleItems.reduce((sum, item, index) => {
			const height = cardHeights[item.id] ?? (index === 0 ? fallbackHeight : 0);
			return sum + height + (index > 0 ? STACK_GAP : 0);
		}, 0)
	);
	const stackHeight = $derived(
		expandP * expandedTotal + (1 - expandP) * fallbackHeight
	);

	function expandedOffset(index: number): number {
		let offset = 0;
		for (let i = 0; i < index; i++) {
			const item = visibleItems[i];
			if (item) offset += (cardHeights[item.id] ?? 0) + STACK_GAP;
		}
		return offset;
	}

	function handleBlur(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
		if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
		hasFocus = false;
		collapse();
	}

	function handleKeyDown(event: KeyboardEvent) {
		// A key press is the start of a keyboard activation, never part of a tap:
		// whatever a taken-away gesture left behind must not be read as one.
		tap.drop();
		if (event.key !== 'Escape') return;
		event.preventDefault();
		collapse();
		// Focus stays where the keyboard put it. Blurring here collapsed the stack
		// *and* threw the user back to the top of the document.
	}

	function handleClick() {
		const gesture = tap.take();
		// Read from where the gesture started, not from now: a browser that
		// focuses the stack on contact expands it mid-tap, and the first tap would
		// then follow `onViewAll` instead of opening the list it was meant to.
		const wasExpanded = gesture ? gesture.state : isExpanded;

		if (!wasExpanded) {
			setExpanded(true);
			if (gesture && gesture.pointerType !== 'mouse') tapExpanded = true;
			return;
		}

		if (onViewAll) {
			onViewAll();
			return;
		}

		collapse();
	}
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet cardContent(item: NotificationStackItem)}
	<span class={cn('flex min-w-0 flex-col gap-1.5 py-4', classNames?.content)}>
		<span class="flex min-w-0 items-start justify-between gap-3">
			<span class={cn('min-w-0 text-sm leading-snug font-medium', classNames?.title)}>
				{@render nodeOrText(item.title)}
			</span>
			{#if item.trailing}
				<span class={cn('shrink-0 text-xs', classNames?.trailing)}>
					{@render nodeOrText(item.trailing)}
				</span>
			{/if}
		</span>
		{#if item.description}
			<span class={cn('text-xs leading-relaxed text-muted-foreground', classNames?.description)}>
				{@render nodeOrText(item.description)}
			</span>
		{/if}
	</span>
{/snippet}

{#if !primaryItem}
	<div
		class={cn(
			'flex w-full max-w-[22rem] items-center justify-center gap-2 rounded-3xl bg-muted/70 px-5 py-8 text-sm font-medium text-muted-foreground',
			className
		)}
	>
		<BellOff class="h-4 w-4" aria-hidden="true" />
		{emptyLabel}
	</div>
{:else}
	<button
		bind:this={rootEl}
		type="button"
		aria-expanded={isExpanded}
		aria-label={isExpanded
			? t('expandedAria', { count: items.length, label: expandedLabel })
			: t('collapsedAria', { count: items.length })}
		onpointerenter={(event) => {
			if (hover.enter(event)) setExpanded(true);
		}}
		onpointerleave={(event) => {
			if (hover.leave(event) && !hasFocus) collapse();
		}}
		onpointerdown={(event) => {
			tap.start(event, isExpanded);
		}}
		onpointercancel={() => tap.drop()}
		onfocus={() => {
			hasFocus = true;
			setExpanded(true);
		}}
		onblur={handleBlur}
		onkeydown={handleKeyDown}
		onclick={handleClick}
		class={cn(
			'relative z-10 block w-full max-w-[22rem] cursor-pointer rounded-3xl text-left text-foreground outline-none',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			className
		)}
	>
		<!-- This invisible first card gives the button its compact intrinsic footprint. -->
		<span aria-hidden="true" class="invisible block p-3">
			<span class="block">
				<span
					class={cn('block rounded-2xl border border-transparent px-4', classNames?.card)}
				>
					{@render cardContent(primaryItem)}
				</span>
			</span>
			<span class="mt-2 block h-9"></span>
		</span>

		<span class="absolute inset-x-0 bottom-0 block p-3">
			<span aria-hidden="true" class="absolute inset-0 rounded-3xl bg-muted"></span>
			<span
				class={cn('relative z-10 block', classNames?.stack)}
				style="height: {stackHeight}px;"
			>
				{#each visibleItems as item, index (item.id)}
					{@const isPrimary = index === 0}
					{@const travelY =
						(1 - expandP) * index * STACK_PEEK + expandP * expandedOffset(index)}
					{@const clipInset = (1 - expandP) * index * STACK_INSET}
					<span
						use:measureCard={item.id}
						style="z-index: {visibleItems.length - index}; transform: translateY({travelY}px); clip-path: inset(0px {clipInset}px round 16px);"
						class={cn(
							'absolute inset-x-0 top-0 block rounded-2xl border border-border/60 bg-background px-4',
							classNames?.card
						)}
					>
						<span class={cn('block', !isPrimary && !isExpanded && 'invisible')}>
							{@render cardContent(item)}
						</span>
					</span>
				{/each}
			</span>

			<span
				class={cn(
					'relative z-10 mt-2 flex min-h-9 items-center gap-2 px-1',
					classNames?.footer
				)}
			>
				<span
					class={cn(
						'grid size-7 shrink-0 place-items-center rounded-full bg-orange-600 text-xs font-medium text-white shadow-[inset_0_1px_2px_rgb(0_0_0/0.2),inset_0_-1px_0_rgb(255_255_255/0.16)] dark:bg-orange-500',
						classNames?.count
					)}
				>
					{items.length}
				</span>
				<span class="flex items-center text-sm font-medium">
					<ActionSwapText
						value={isExpanded ? 'expanded' : 'collapsed'}
						animation="roll"
						text={isExpanded ? expandedLabel : collapsedLabel}
					/>
					{#if isExpanded}
						<ArrowUpRight class="size-4" aria-hidden="true" />
					{/if}
				</span>
			</span>
		</span>
	</button>
{/if}
