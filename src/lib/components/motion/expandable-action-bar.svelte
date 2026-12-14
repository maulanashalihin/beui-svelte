<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ExpandableActionBarSize = 'sm' | 'md';

	export type ExpandableActionBarItem = {
		/** Unique key, matched against `activeId`. */
		id: string;
		/** Text shown beside the icon while expanded. A string also becomes the tooltip. */
		label: string | Snippet;
		/** Icon shown in the button at all times. */
		icon: Snippet;
		/** Called when the action runs, before the bar's `onAction`. */
		onClick?: () => void;
		/** Dims the button and blocks presses. */
		disabled?: boolean;
		/** Marks the item active and applies `classNames.activeItem`. */
		active?: boolean;
		/** Small count or marker on the button. Pinned to the corner while collapsed. */
		badge?: string | Snippet;
		/** Keyboard hint shown after the label while expanded, on wider screens. */
		shortcut?: string | Snippet;
	};

	export type ExpandableActionBarClassNames = {
		/** Classes for the outer wrapper. */
		root?: string;
		/** Classes for the pill that holds the buttons. */
		track?: string;
		/** Classes for every action button. */
		item?: string;
		/** Classes added to the active action button. */
		activeItem?: string;
		/** Classes for the icon wrapper. */
		icon?: string;
		/** Classes for the expanding label. */
		label?: string;
		/** Classes for the badge. */
		badge?: string;
		/** Classes for the shortcut hint. */
		shortcut?: string;
	};

	export interface ExpandableActionBarProps {
		/** Actions shown as icon buttons, in order. */
		items: ExpandableActionBarItem[];
		/** Whether labels are shown, for controlled use (`bind:expanded`). */
		expanded?: boolean;
		/** Whether the bar starts expanded when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the bar expands or collapses. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Id of the item to mark active. Falls back to an item's own `active` flag. */
		activeId?: string;
		/** Called with the item after its own `onClick` when an action runs. */
		onAction?: (item: ExpandableActionBarItem) => void;
		/** Height and spacing of the bar. Default: "md" */
		size?: ExpandableActionBarSize;
		/**
		 * Expand when a pointer that hovers rests on the bar. Default true. It also
		 * governs the touch equivalent: with no hover to reveal the labels, the
		 * first tap expands the bar and runs no action, and the second one acts.
		 * Set false to make every tap and click act immediately.
		 */
		expandOnHover?: boolean;
		/** Expand when keyboard focus moves into the bar. Default: true */
		expandOnFocus?: boolean;
		/** Wait before collapsing after the pointer or focus leaves, in ms. Default: 90 */
		collapseDelay?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each inner part, keyed by slot. */
		classNames?: ExpandableActionBarClassNames;
		/** Replaces an item's icon, label, badge and shortcut with custom content. */
		renderItem?: Snippet<
			[ExpandableActionBarItem, { expanded: boolean; active: boolean }]
		>;
	}

	const SIZE_CLASS: Record<ExpandableActionBarSize, string> = {
		sm: 'min-h-9 gap-1 p-1 text-xs',
		md: 'min-h-11 gap-1.5 p-1.5 text-sm'
	};

	const ITEM_HEIGHT_CLASS: Record<ExpandableActionBarSize, string> = {
		sm: 'h-7',
		md: 'h-8'
	};
</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_SWAP } from '../../ease';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { createHoverGesture } from '../../hooks/use-hover-gesture';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { createTapGesture } from '../../hooks/use-tap-gesture';
	import { cn } from '../../utils';
	import ExpandableActionBarItemComp from './expandable-action-bar-item.svelte';

	let {
		items,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		activeId,
		onAction,
		size = 'md',
		expandOnHover = true,
		expandOnFocus = true,
		collapseDelay = 90,
		class: className,
		classNames,
		renderItem
	}: ExpandableActionBarProps = $props();

	const reduce = useReducedMotion();

	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(
		expandedProp === undefined ? internalExpanded : expandedProp
	);

	function setIsExpanded(next: boolean) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	let hoveredId = $state<string | null>(null);
	// Set by the tap that expands the bar, and the reason the outside-tap
	// dismisser exists at all - a hovering pointer has its own way out.
	let tapExpanded = $state(false);
	let trackEl = $state<HTMLDivElement | null>(null);
	let collapseTimer: ReturnType<typeof setTimeout> | null = null;
	// What the last gesture on an action was, and whether the bar was already
	// expanded when it started. A click reports neither.
	const tap = createTapGesture<boolean>();
	const hover = createHoverGesture();

	function clearCollapseTimer() {
		if (collapseTimer) clearTimeout(collapseTimer);
		collapseTimer = null;
	}

	function openBar() {
		clearCollapseTimer();
		setIsExpanded(true);
	}

	function closeBar() {
		clearCollapseTimer();
		collapseTimer = setTimeout(() => {
			setIsExpanded(false);
			hoveredId = null;
			tapExpanded = false;
		}, collapseDelay);
	}

	onDestroy(clearCollapseTimer);

	// A collapse from outside takes the labels with it, so the arm the tap that
	// expanded the bar left behind has to go too - otherwise the next tap runs
	// an action whose label nobody can read. Only on the way down from expanded:
	// a controlled bar that declined to expand at all keeps its arm, which is
	// what lets its second tap act.
	let wasExpanded = untrack(() => isExpanded);
	$effect(() => {
		if (wasExpanded && !isExpanded) tapExpanded = false;
		wasExpanded = isExpanded;
	});

	// A finger never hovers and Safari does not focus a button on tap, so a bar a
	// tap expanded would have nothing to close it. The tap that lands elsewhere
	// stands in for the pointer leaving - and it is consumed rather than passed
	// through, because the labelled bar is exactly the kind of surface people
	// dismiss by tapping just past it, over whatever control is there.
	useDismiss({
		open: () => tapExpanded && isExpanded,
		onDismiss: () => closeBar(),
		layerEl: () => trackEl,
		behavior: 'consume'
	});

	const activeItemId = $derived(activeId ?? items.find((item) => item.active)?.id);
	const highlightId = $derived(hoveredId ?? activeItemId);

	// The highlight pill glides between buttons on the item spring, tracking
	// the buttons as the labels expand and shift them.
	const hlX = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	const hlY = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	const hlW = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});

	function measureHighlight() {
		const track = trackEl;
		const id = untrack(() => highlightId);
		if (!track || !id) return;
		const button = Array.from(
			track.querySelectorAll<HTMLElement>('[data-action-id]')
		).find((node) => node.dataset.actionId === id);
		if (!button) return;
		if (reduce.current) {
			void hlX.set(button.offsetLeft, { instant: true });
			void hlY.set(button.offsetTop, { instant: true });
			void hlW.set(button.offsetWidth, { instant: true });
			return;
		}
		hlX.target = button.offsetLeft;
		hlY.target = button.offsetTop;
		hlW.target = button.offsetWidth;
	}

	$effect(() => {
		void highlightId;
		void isExpanded;
		void items;
		measureHighlight();
	});

	$effect(() => {
		const track = trackEl;
		if (!track || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measureHighlight);
		observer.observe(track);
		return () => observer.disconnect();
	});

	function handleItemClick(item: ExpandableActionBarItem, event: MouseEvent) {
		(event.currentTarget as HTMLButtonElement).blur();
		const gesture = tap.take();
		// Nothing reveals the labels to a finger, so the first tap expands the
		// bar and the next one runs the action. The bar state is read from the
		// gesture's start: a browser that focuses the button on contact expands
		// it mid-tap, and that first tap would otherwise fire the action it was
		// meant to reveal. `tapExpanded` arms the second tap, so a controlled
		// bar that declines to expand still runs the action rather than
		// swallowing every tap.
		const firstTap =
			gesture !== null &&
			gesture.pointerType !== 'mouse' &&
			!gesture.state &&
			!tapExpanded;
		if (firstTap && expandOnHover) {
			tapExpanded = true;
			openBar();
			hoveredId = item.id;
			return;
		}
		item.onClick?.();
		onAction?.(item);
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	onpointerenter={(event) => {
		// The gesture is told about every enter, `expandOnHover` or not: it is
		// what the matching leave is read against.
		if (hover.enter(event) && expandOnHover) openBar();
	}}
	onpointerleave={(event) => {
		if (!hover.leave(event)) return;
		hoveredId = null;
		if (expandOnHover) closeBar();
	}}
	onfocusin={() => {
		if (expandOnFocus) openBar();
	}}
	onfocusout={(event) => {
		const target = event.relatedTarget as Node | null;
		if ((!target || !(event.currentTarget as HTMLElement).contains(target)) && expandOnFocus) {
			closeBar();
		}
	}}
	class={cn('inline-flex max-w-full', classNames?.root, className)}
>
	<div
		bind:this={trackEl}
		class={cn(
			// Labelled actions can outgrow the space the bar sits in - the pill
			// stays inside it and scrolls its rail rather than running off the
			// edge, where the last action is unreachable.
			'scrollbar-hide relative inline-flex max-w-full items-center overflow-x-auto overflow-y-hidden rounded-full border border-border bg-card/90 shadow-2xl backdrop-blur-xl',
			SIZE_CLASS[size],
			classNames?.track
		)}
	>
		{#if highlightId}
			<span
				aria-hidden="true"
				style="transform: translate({hlX.current}px, {hlY.current}px); width: {hlW.current}px;"
				class={cn(
					'pointer-events-none absolute left-0 top-0 -z-10 rounded-full bg-muted/80',
					ITEM_HEIGHT_CLASS[size]
				)}
			></span>
		{/if}
		{#each items as item (item.id)}
			{@const isActive = Boolean(item.active) || activeId === item.id}
			<ExpandableActionBarItemComp
				{item}
				{size}
				expanded={isExpanded}
				highlighted={highlightId === item.id}
				active={isActive}
				reduce={reduce.current}
				itemClass={classNames?.item}
				activeItemClass={classNames?.activeItem}
				iconClass={classNames?.icon}
				labelClass={classNames?.label}
				badgeClass={classNames?.badge}
				shortcutClass={classNames?.shortcut}
				{renderItem}
				onItemPointerEnter={(event) => {
					if (!hover.enter(event)) return;
					clearCollapseTimer();
					hoveredId = item.id;
				}}
				onItemPointerDown={(event) => {
					tap.start(event, isExpanded);
				}}
				onItemPointerCancel={() => tap.drop()}
				onItemKeyDown={() => tap.drop()}
				onItemClick={(event) => handleItemClick(item, event)}
			/>
		{/each}
	</div>
</div>
