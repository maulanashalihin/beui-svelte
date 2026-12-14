<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const previewRailMessages = {
		label: 'Section navigation'
	};

	export type PreviewRailMessages = typeof previewRailMessages;

	export interface PreviewRailItem {
		/** Unique key, used for the active item and passed to `onActiveChange`. */
		id: string;
		/** Title of the preview card and the tick's accessible name. */
		label: string;
		/** Accessible name for the tick when it should differ from `label`. */
		ariaLabel?: string;
		/** Muted text under the title in the preview card (text or a snippet). */
		description?: string | Snippet;
		/** Makes the tick a link; on touch, the first tap shows the preview. */
		href?: string;
		/** Link target for `href`. */
		target?: '_blank' | '_self' | '_parent' | '_top';
		/** Link `rel`. Default: "noreferrer noopener" when `target` is "_blank" */
		rel?: string;
	}

	export interface PreviewRailProps {
		/** Rail entries, each a tick with a preview card and an optional link. */
		items: PreviewRailItem[];
		/** Accessible name for the rail's nav element. Default: "Section navigation" */
		label?: string;
		/** Lay the ticks out in a column or a row. Default: "vertical" */
		orientation?: 'vertical' | 'horizontal';
		/** The selected item id, for controlled use (`bind:activeId`). */
		activeId?: string;
		/** The initial selected item id when uncontrolled. Default: the first item. */
		defaultActiveId?: string;
		/** Called with the item id when an item is selected. */
		onActiveChange?: (id: string) => void;
		/** Called with the item when it is clicked or tapped. */
		onItemSelect?: (item: PreviewRailItem) => void;
		/**
		 * Custom content for the hover card, receiving the item.
		 * Default: the item's label and description.
		 */
		preview?: Snippet<[PreviewRailItem]>;
		/** Show a preview card beside the hovered or focused tick. Default: true */
		showPreview?: boolean;
		/** Which side of the rail the vertical preview card sits on. Default: "after" */
		previewSide?: 'before' | 'after';
		/** Keep the selected tick lit when nothing is hovered or focused. Default: false */
		highlightActive?: boolean;
		/** Length of each tick's slot along the rail (px). Default: 24 */
		itemSize?: number;
		/** Content shown beside the rail. */
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto the nav element that holds the ticks. */
		railClassName?: string;
		/** Classes merged onto the layer that positions the preview cards. */
		previewContainerClassName?: string;
		/** Classes merged onto the wrapper around the shown preview card. */
		previewClassName?: string;
		/** Override any built-in string. */
		labels?: Partial<PreviewRailMessages>;
	}

	function previewIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 4}px); filter: blur(${(1 - t) * 6}px);`
		};
	}

	function previewOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 120,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -2}px); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { createHoverGesture } from '../../hooks/use-hover-gesture';
	import { createTapGesture } from '../../hooks/use-tap-gesture';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		items,
		label: labelProp,
		orientation = 'vertical',
		activeId: activeIdProp = $bindable(),
		defaultActiveId,
		onActiveChange,
		onItemSelect,
		preview,
		showPreview = true,
		previewSide = 'after',
		highlightActive = false,
		itemSize = 24,
		children,
		class: className,
		railClassName,
		previewContainerClassName,
		previewClassName,
		labels
	}: PreviewRailProps = $props();

	const t = useMessages('previewRail', previewRailMessages, () => labels);
	const label = $derived(labelProp ?? t('label'));
	const reduce = useReducedMotion();
	const isHorizontal = $derived(orientation === 'horizontal');

	let rootEl = $state<HTMLDivElement | null>(null);
	let navEl = $state<HTMLElement | null>(null);
	let internalActiveId = $state<string>(untrack(() => defaultActiveId ?? items[0]?.id ?? ''));
	let hoveredId = $state<string | null>(null);
	// A finger cannot hover, so a tap lights the tick instead. Kept apart from
	// the hovered one: they end in different ways, and a stray mouse move must
	// not clear a tick the keyboard or a tap chose.
	let pinnedId = $state<string | null>(null);
	let focusedId = $state<string | null>(null);
	// A click carries no pointerType, so the pointerdown before it is what says
	// whether the activation was a tap. Keyboard activation has none at all.
	const tap = createTapGesture<boolean>();
	const hover = createHoverGesture();

	// The next tap outside the rail stands in for the pointer leaving it. The
	// card is a preview, so that tap passes through to whatever it landed on.
	useDismiss({
		open: () => pinnedId !== null,
		onDismiss: () => {
			pinnedId = null;
		},
		layerEl: () => rootEl
	});

	const requestedActiveId = $derived(activeIdProp ?? internalActiveId);
	const selectedId = $derived(
		items.some((item) => item.id === requestedActiveId)
			? requestedActiveId
			: (items[0]?.id ?? '')
	);
	const displayedId = $derived(hoveredId ?? pinnedId ?? focusedId ?? '');
	const highlightedId = $derived(displayedId || (highlightActive ? selectedId : ''));
	const displayedIndex = $derived(items.findIndex((item) => item.id === highlightedId));
	const rowTemplate = $derived(
		items.length ? `repeat(${items.length}, ${itemSize}px)` : undefined
	);

	function selectItem(id: string) {
		if (activeIdProp === undefined) internalActiveId = id;
		else activeIdProp = id;
		onActiveChange?.(id);
	}

	function scaleForIndex(index: number): number {
		if (displayedIndex < 0) return 0.25;
		const distance = Math.abs(index - displayedIndex);
		return distance === 0 ? 1 : distance === 1 ? 0.68 : distance === 2 ? 0.44 : 0.25;
	}

	// Tick springs (folded SPRING_LAYOUT), one per item.
	const tickOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const tickSprings = new Map<string, Spring<number>>();
	function tickSpring(id: string, initial: number): Spring<number> {
		let spring = tickSprings.get(id);
		if (!spring) {
			spring = new Spring(initial, tickOpts);
			tickSprings.set(id, spring);
		}
		return spring;
	}
	$effect(() => {
		items.forEach((item, index) => {
			const spring = tickSpring(item.id, scaleForIndex(index));
			if (reduce.current) void spring.set(scaleForIndex(index), { instant: true });
			else spring.target = scaleForIndex(index);
		});
	});

	// Pointer tracking over the rail is rAF-throttled: one index resolution
	// per frame from the latest pointer position.
	let navRaf = 0;
	let pendingPoint: {
		clientX: number;
		clientY: number;
		pointerId: number;
		pointerType: string;
		buttons: number;
	} | null = null;
	$effect(
		() => () => {
			if (navRaf) cancelAnimationFrame(navRaf);
		}
	);

	function onNavPointerMove(event: PointerEvent) {
		pendingPoint = {
			clientX: event.clientX,
			clientY: event.clientY,
			pointerId: event.pointerId,
			pointerType: event.pointerType,
			buttons: event.buttons
		};
		if (navRaf) return;
		navRaf = requestAnimationFrame(() => {
			navRaf = 0;
			const point = pendingPoint;
			pendingPoint = null;
			const nav = navEl;
			if (!point || !nav || items.length === 0) return;
			if (!hover.enter(point)) return;
			const rect = nav.getBoundingClientRect();
			const offset = isHorizontal ? point.clientX - rect.left : point.clientY - rect.top;
			const index = Math.max(
				0,
				Math.min(items.length - 1, Math.floor(offset / Math.max(1, itemSize)))
			);
			const target = items[index];
			if (target) hoveredId = target.id;
		});
	}

	function handlePointerEnter(item: PreviewRailItem, event: PointerEvent) {
		if (hover.enter(event)) hoveredId = item.id;
	}

	function handlePointerDown(item: PreviewRailItem, event: PointerEvent) {
		tap.start(event, pinnedId === item.id);
		focusedId = null;
	}

	function handleFocus(item: PreviewRailItem, event: FocusEvent) {
		const target = event.currentTarget;
		if (target instanceof HTMLElement && target.matches(':focus-visible')) {
			focusedId = item.id;
		}
	}

	function handleSelect(item: PreviewRailItem, event: MouseEvent) {
		const gesture = tap.take();
		const tapped = gesture !== null && gesture.pointerType !== 'mouse';
		if (tapped) {
			// A link would otherwise show its preview and leave the page in
			// the same tap, so the card is never read: the first tap lights
			// the tick, the second follows the link.
			if (item.href && !gesture.state) {
				event.preventDefault();
				pinnedId = item.id;
				return;
			}
			pinnedId = item.id;
		}
		selectItem(item.id);
		onItemSelect?.(item);
	}
</script>

{#snippet tickMark(spring: Spring<number>, highlighted: boolean)}
	<span
		data-slot="preview-rail-tick"
		aria-hidden="true"
		class={cn(
			'block bg-current',
			isHorizontal ? 'h-12 w-0.5 origin-bottom' : 'h-0.5 w-12 origin-left',
			highlighted && 'text-foreground'
		)}
		style="transform: {isHorizontal
			? `scaleY(${spring.current})`
			: `scaleX(${spring.current})`};"
	></span>
{/snippet}

{#snippet defaultPreview(item: PreviewRailItem)}
	{@const description = item.description}
	<div data-slot="preview-rail-card" class="rounded-2xl border border-border bg-card p-4 shadow-sm">
		<p data-slot="preview-rail-title" class="font-medium text-card-foreground">
			{item.label}
		</p>
		{#if description}
			<div
				data-slot="preview-rail-description"
				class="mt-1 text-sm leading-6 text-muted-foreground"
			>
				{#if typeof description === 'string'}
					{description}
				{:else}
					{@render description()}
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<div
	bind:this={rootEl}
	onfocusout={(event) => {
		// Both tick sources leave with the focus: a tap does not always land
		// focus, but when it does, tabbing away must not strand the card.
		const next = event.relatedTarget;
		if (!(next instanceof Node && rootEl?.contains(next))) {
			focusedId = null;
			pinnedId = null;
		}
	}}
	class={cn(
		'isolate relative flex w-full overflow-visible',
		isHorizontal ? 'min-h-64 flex-col items-center justify-center' : 'min-h-80',
		className
	)}
>
	<nav
		bind:this={navEl}
		aria-label={label}
		onpointermove={onNavPointerMove}
		onpointerleave={(event) => {
			// A touch pointer leaves on lift, which would clear the tick the tap
			// just chose - that one is cleared by the outside tap instead.
			if (hover.leave(event)) hoveredId = null;
		}}
		style={rowTemplate
			? isHorizontal
				? `grid-template-columns: ${rowTemplate};`
				: `grid-template-rows: ${rowTemplate};`
			: undefined}
		class={cn(
			'relative z-10 grid shrink-0',
			isHorizontal ? 'h-12 w-fit max-w-full self-center justify-center' : 'w-12 content-center',
			railClassName
		)}
	>
		{#each items as item, index (item.id)}
			{@const selected = item.id === selectedId}
			{@const highlighted = item.id === highlightedId}
			{@const spring = tickSpring(item.id, scaleForIndex(index))}
			{@const sharedClassName = cn(
				'relative flex text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
				isHorizontal ? 'h-12 w-6 items-end justify-center' : 'h-6 w-12 items-center'
			)}
			{@const sharedStyle = isHorizontal ? `width: ${itemSize}px;` : `height: ${itemSize}px;`}
			{#if item.href}
				<a
					data-slot="preview-rail-item"
					href={item.href}
					target={item.target}
					rel={item.rel ?? (item.target === '_blank' ? 'noreferrer noopener' : undefined)}
					aria-label={item.ariaLabel ?? item.label}
					aria-current={selected ? 'page' : undefined}
					onpointerenter={(event) => handlePointerEnter(item, event)}
					onpointerdown={(event) => handlePointerDown(item, event)}
					onpointercancel={() => tap.drop()}
					onkeydown={() => tap.drop()}
					onfocus={(event) => handleFocus(item, event)}
					onclick={(event) => handleSelect(item, event)}
					style={sharedStyle}
					class={sharedClassName}
				>
					{@render tickMark(spring, highlighted)}
				</a>
			{:else}
				<button
					data-slot="preview-rail-item"
					type="button"
					aria-label={item.ariaLabel ?? item.label}
					aria-current={selected ? 'location' : undefined}
					onpointerenter={(event) => handlePointerEnter(item, event)}
					onpointerdown={(event) => handlePointerDown(item, event)}
					onpointercancel={() => tap.drop()}
					onkeydown={() => tap.drop()}
					onfocus={(event) => handleFocus(item, event)}
					onclick={(event) => handleSelect(item, event)}
					style={sharedStyle}
					class={sharedClassName}
				>
					{@render tickMark(spring, highlighted)}
				</button>
			{/if}
		{/each}
	</nav>

	{#if showPreview}
		<div
			aria-hidden="true"
			style={rowTemplate
				? isHorizontal
					? `grid-template-columns: ${rowTemplate};`
					: `grid-template-rows: ${rowTemplate};`
				: undefined}
			class={cn(
				'pointer-events-none absolute z-50 grid',
				isHorizontal
					? 'top-1/2 left-1/2 h-5 w-fit max-w-full -translate-x-1/2 -translate-y-1/2 justify-center'
					: previewSide === 'before'
						? 'inset-y-0 right-16 left-4 content-center'
						: 'inset-y-0 right-4 left-16 content-center',
				previewContainerClassName
			)}
		>
			{#each items as item (item.id)}
				<div
					style={isHorizontal ? `width: ${itemSize}px;` : `height: ${itemSize}px;`}
					class={cn(
						'relative flex items-center',
						isHorizontal && 'justify-center'
					)}
				>
					{#if item.id === displayedId}
						<div
							class={cn(
								isHorizontal
									? 'absolute bottom-12 left-1/2 w-72 -translate-x-1/2'
									: cn('w-full max-w-sm', previewSide === 'before' && 'ml-auto'),
								previewClassName
							)}
						>
							<div
								in:previewIn={{ reduce: reduce.current }}
								out:previewOut={{ reduce: reduce.current }}
							>
								{#if preview}
									{@render preview(item)}
								{:else}
									{@render defaultPreview(item)}
								{/if}
							</div>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}

	{#if children}
		<div class="min-h-0 min-w-0 flex-1">{@render children()}</div>
	{/if}
</div>
