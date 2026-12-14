<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const swipeableListMessages = {
		actionsFor: 'Actions for {title}',
		showActions: 'Show actions'
	};

	export type SwipeableListMessages = typeof swipeableListMessages;

	export type SwipeSide = 'left' | 'right';

	export type SwipeableListValue = {
		/** The `id` of the open row. */
		id: string;
		/** Which action rail is revealed on the open row. */
		side: SwipeSide;
	};

	export type SwipeActionTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

	export type SwipeAction = {
		/** Unique key for the action within its row. */
		id: string;
		/** Screen-reader name of the button; strings also become its `aria-label`. */
		label: string | Snippet;
		/** Icon shown inside the round action button. */
		icon: Snippet;
		/** Icon color for the action. Default: "neutral" */
		tone?: SwipeActionTone;
		/** Dims the button and blocks presses. */
		disabled?: boolean;
		/** Called with the row when this action is pressed, before `onAction`. */
		onClick?: (item: SwipeableListItem) => void;
	};

	export type SwipeableListItem = {
		/** Unique key for the row, also used in `value`. */
		id: string;
		/** Main line of the row; a string also names its actions button. */
		title?: string | Snippet;
		/** Muted line under the title. */
		description?: string | Snippet;
		/** Small trailing content at the row end, such as a time. */
		meta?: string | Snippet;
		/** Content before the text, such as an avatar or icon. */
		leading?: Snippet;
		/** Custom row content in place of the default layout. */
		content?: Snippet;
		/** Actions revealed on the left edge by swiping right. */
		leftActions?: SwipeAction[];
		/** Actions revealed on the right edge by swiping left. */
		rightActions?: SwipeAction[];
		/** Dims the row and turns off swiping and its actions button. */
		disabled?: boolean;
	};

	export type SwipeableListClassNames = {
		/** Classes for the list wrapper. */
		root?: string;
		/** Classes for each row's outer frame. */
		item?: string;
		/** Classes for the layer behind the row that holds the actions. */
		rail?: string;
		/** Classes for each action button. */
		action?: string;
		/** Classes for the draggable card on top of the actions. */
		surface?: string;
		/** Classes for the wrapper around `leading`. */
		leading?: string;
		/** Classes for the column that holds the title and description. */
		content?: string;
		/** Classes for the title line. */
		title?: string;
		/** Classes for the description line. */
		description?: string;
		/** Classes for the trailing meta content. */
		meta?: string;
	};

	export interface SwipeableListProps {
		/** Rows to render, each with optional left and right swipe actions. */
		items: SwipeableListItem[];
		/** The open row and side, or null when all are closed (`bind:value` for controlled use). */
		value?: SwipeableListValue | null;
		/** The initially open row and side when uncontrolled. Default: null */
		defaultValue?: SwipeableListValue | null;
		/** Called with the open row and side, or null, when a row opens or closes. */
		onValueChange?: (value: SwipeableListValue | null) => void;
		/** Called with the row, action and side when an action button is pressed. */
		onAction?: (payload: {
			item: SwipeableListItem;
			action: SwipeAction;
			side: SwipeSide;
		}) => void;
		/** Width of each revealed action button (px). Default: 56 */
		actionWidth?: number;
		/** Minimum drag distance that opens a row on release (px). Default: 34 */
		revealThreshold?: number;
		/** Close the row after one of its actions runs. Default: true */
		closeOnAction?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each inner part, such as rows, rails, actions and text. */
		classNames?: SwipeableListClassNames;
		/** Custom content for a row's surface, in place of its title and description. */
		renderItem?: Snippet<[SwipeableListItem]>;
		/** Override any built-in string. */
		labels?: Partial<SwipeableListMessages>;
	}

	// Distance-based release spring keeps short rebounds and full reveals feeling
	// equally direct, closer to native mobile list interactions.
	const ROW_SETTLE = { stiffness: 560, damping: 48, mass: 0.82 } as const;
	const OPEN_DISTANCE_RATIO = 0.46;
	const CLOSE_DISTANCE_RATIO = 0.72;
	const OPEN_VELOCITY = 720;
	const CLOSE_VELOCITY = 320;
	const FLING_DISTANCE = 14;
	const RELEASE_VELOCITY_LIMIT = 1500;
	const DRAG_ELASTIC = 0.04;

	const ACTION_TONE_CLASS: Record<SwipeActionTone, string> = {
		neutral: 'text-muted-foreground group-hover:text-foreground',
		primary: 'text-foreground',
		success: 'text-emerald-600 dark:text-emerald-400',
		warning: 'text-amber-600 dark:text-amber-400',
		danger: 'text-destructive'
	};
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { Ellipsis } from 'lucide-svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CONTENT_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		onAction,
		actionWidth = 56,
		revealThreshold = 34,
		closeOnAction = true,
		class: className,
		classNames,
		renderItem,
		labels
	}: SwipeableListProps = $props();

	const t = useMessages('swipeableList', swipeableListMessages, () => labels);
	const reduce = useReducedMotion();

	let internalValue = $state<SwipeableListValue | null>(untrack(() => defaultValue));
	const openValue = $derived(valueProp === undefined ? internalValue : valueProp);

	function setOpenValue(next: SwipeableListValue | null) {
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	const settleOpts = {
		stiffness: ROW_SETTLE.stiffness / ROW_SETTLE.mass,
		damping: ROW_SETTLE.damping / ROW_SETTLE.mass
	};

	type RowMotion = { x: Spring<number>; commandedTarget: number };
	const rowMotions = new Map<string, RowMotion>();
	const surfaceEls = new Map<string, HTMLElement>();
	const railEls = new Map<string, HTMLElement>();
	const toggleEls = new Map<string, HTMLButtonElement>();
	const railIds = new Map<string, string>();
	let railCounter = 0;

	function railIdFor(id: string): string {
		let railId = railIds.get(id);
		if (!railId) {
			railId = `beui-swipeable-rail-${++railCounter}`;
			railIds.set(id, railId);
		}
		return railId;
	}

	function leftWidthOf(item: SwipeableListItem): number {
		return (item.leftActions?.length ?? 0) * actionWidth;
	}
	function rightWidthOf(item: SwipeableListItem): number {
		return (item.rightActions?.length ?? 0) * actionWidth;
	}
	function targetFor(item: SwipeableListItem, side: SwipeSide | null): number {
		return side === 'left' ? leftWidthOf(item) : side === 'right' ? -rightWidthOf(item) : 0;
	}
	function openSideFor(item: SwipeableListItem): SwipeSide | null {
		return openValue?.id === item.id ? openValue.side : null;
	}

	function rowMotion(item: SwipeableListItem): RowMotion {
		let motion = rowMotions.get(item.id);
		if (!motion) {
			const initial = targetFor(item, openSideFor(item));
			motion = {
				x: new Spring(initial, settleOpts),
				commandedTarget: initial
			};
			rowMotions.set(item.id, motion);
		}
		return motion;
	}

	function settleX(motion: RowMotion, nextX: number) {
		motion.commandedTarget = nextX;
		if (reduce.current) void motion.x.set(nextX, { instant: true });
		else motion.x.target = nextX;
	}

	function snapTo(item: SwipeableListItem, side: SwipeSide | null) {
		setOpenValue(side ? { id: item.id, side } : null);
		settleX(rowMotion(item), targetFor(item, side));
	}

	$effect(() => {
		const currentItems = items;
		const currentOpen = openValue;
		untrack(() => {
			for (const item of currentItems) {
				const motion = rowMotion(item);
				const side = currentOpen?.id === item.id ? currentOpen.side : null;
				const target = targetFor(item, side);
				if (motion.commandedTarget !== target) settleX(motion, target);
			}
		});
	});

	// Set when the keyboard opens a side, so focus follows into its actions once
	// the rail stops being inert.
	let focusActionsPending = false;
	$effect(() => {
		const opened = openValue;
		if (!opened || !focusActionsPending) return;
		untrack(() => {
			focusActionsPending = false;
			railEls
				.get(opened.id)
				?.querySelector<HTMLButtonElement>(`[data-side="${opened.side}"] button:not(:disabled)`)
				?.focus();
		});
	});

	function registerSurface(node: HTMLElement, id: string) {
		surfaceEls.set(id, node);
		return {
			update(newId: string) {
				surfaceEls.delete(id);
				id = newId;
				surfaceEls.set(id, node);
			},
			destroy() {
				surfaceEls.delete(id);
			}
		};
	}
	function registerRail(node: HTMLElement, id: string) {
		railEls.set(id, node);
		return {
			update(newId: string) {
				railEls.delete(id);
				id = newId;
				railEls.set(id, node);
			},
			destroy() {
				railEls.delete(id);
			}
		};
	}
	function registerToggle(node: HTMLButtonElement, id: string) {
		toggleEls.set(id, node);
		return {
			update(newId: string) {
				toggleEls.delete(id);
				id = newId;
				toggleEls.set(id, node);
			},
			destroy() {
				toggleEls.delete(id);
			}
		};
	}

	type DragRecord = {
		id: string;
		pointerId: number;
		startClientX: number;
		startClientY: number;
		startPos: number;
		engaged: boolean;
		samples: { x: number; t: number }[];
	};
	let drag: DragRecord | null = null;

	function clampReleaseVelocity(velocity: number) {
		return Math.max(-RELEASE_VELOCITY_LIMIT, Math.min(RELEASE_VELOCITY_LIMIT, velocity));
	}

	function dragVelocityX(record: DragRecord): number {
		const now = record.samples[record.samples.length - 1];
		if (!now) return 0;
		const start =
			record.samples.find((sample) => now.t - sample.t <= 100) ?? record.samples[0];
		const dt = (now.t - start.t) / 1000;
		if (dt <= 0) return 0;
		return (now.x - start.x) / dt;
	}

	function onSurfacePointerDown(
		item: SwipeableListItem,
		event: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (item.disabled || drag) return;
		const motion = rowMotion(item);
		drag = {
			id: item.id,
			pointerId: event.pointerId,
			startClientX: event.clientX,
			startClientY: event.clientY,
			startPos: motion.x.current,
			engaged: false,
			samples: [{ x: event.clientX, t: performance.now() }]
		};
	}

	function onSurfacePointerMove(
		item: SwipeableListItem,
		event: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (!drag || drag.id !== item.id || event.pointerId !== drag.pointerId) return;
		const now = performance.now();
		drag.samples.push({ x: event.clientX, t: now });
		drag.samples = drag.samples.filter((sample) => now - sample.t <= 150);
		const dx = event.clientX - drag.startClientX;
		const dy = event.clientY - drag.startClientY;
		if (!drag.engaged) {
			// Engage only once the gesture is clearly sideways, so taps and
			// vertical scrolls (touch-pan-y) keep their native meaning and a
			// tap's click still lands on the control under it.
			if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
			drag.engaged = true;
			const motion = rowMotion(item);
			void motion.x.set(motion.x.current, { instant: true });
			if (openValue && openValue.id !== item.id) setOpenValue(null);
			capturePointer(event.currentTarget, event.pointerId);
		}
		const motion = rowMotion(item);
		const leftWidth = leftWidthOf(item);
		const rightWidth = rightWidthOf(item);
		const raw = drag.startPos + dx;
		const constrained =
			raw > leftWidth
				? leftWidth + (raw - leftWidth) * DRAG_ELASTIC
				: raw < -rightWidth
					? -rightWidth + (raw + rightWidth) * DRAG_ELASTIC
					: raw;
		void motion.x.set(constrained, { instant: true });
	}

	function endDrag(
		item: SwipeableListItem,
		cancelled: boolean,
		event?: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (!drag || drag.id !== item.id) return;
		if (event && event.pointerId !== drag.pointerId) return;
		const wasEngaged = drag.engaged;
		const pointerId = drag.pointerId;
		if (event) {
			drag.samples.push({ x: event.clientX, t: performance.now() });
			const surface = surfaceEls.get(item.id);
			if (surface) releasePointer(surface, pointerId);
		}
		const record = drag;
		drag = null;
		if (!wasEngaged) return;

		const motion = rowMotion(item);
		const openSide = openSideFor(item);
		if (cancelled) {
			snapTo(item, openSide);
			return;
		}

		const velocity = clampReleaseVelocity(dragVelocityX(record));
		const latest = motion.x.current;
		const leftWidth = leftWidthOf(item);
		const rightWidth = rightWidthOf(item);
		const leftOpenThreshold = Math.max(revealThreshold, leftWidth * OPEN_DISTANCE_RATIO);
		const rightOpenThreshold = Math.max(revealThreshold, rightWidth * OPEN_DISTANCE_RATIO);

		if (openSide === 'left') {
			if (latest < leftWidth * CLOSE_DISTANCE_RATIO || velocity < -CLOSE_VELOCITY) {
				snapTo(item, null);
			} else {
				snapTo(item, 'left');
			}
			return;
		}
		if (openSide === 'right') {
			if (Math.abs(latest) < rightWidth * CLOSE_DISTANCE_RATIO || velocity > CLOSE_VELOCITY) {
				snapTo(item, null);
			} else {
				snapTo(item, 'right');
			}
			return;
		}
		if (
			leftWidth > 0 &&
			latest > 0 &&
			(latest > leftOpenThreshold ||
				(velocity > OPEN_VELOCITY && latest > FLING_DISTANCE))
		) {
			snapTo(item, 'left');
			return;
		}
		if (
			rightWidth > 0 &&
			latest < 0 &&
			(latest < -rightOpenThreshold ||
				(velocity < -OPEN_VELOCITY && latest < -FLING_DISTANCE))
		) {
			snapTo(item, 'right');
			return;
		}
		snapTo(item, null);
	}

	function handleAction(item: SwipeableListItem, action: SwipeAction, side: SwipeSide) {
		action.onClick?.(item);
		onAction?.({ item, action, side });
		if (closeOnAction) {
			// The rail turns inert as the row closes; keep focus on the row.
			const rail = railEls.get(item.id);
			const active = document.activeElement;
			if (active && rail?.contains(active)) toggleEls.get(item.id)?.focus();
			snapTo(item, null);
		}
	}

	function openFromKeyboard(item: SwipeableListItem, side: SwipeSide) {
		if ((side === 'left' ? leftWidthOf(item) : rightWidthOf(item)) === 0) return;
		focusActionsPending = true;
		snapTo(item, side);
	}

	// Keyboard stand-in for the swipe: the arrow keys move the row the way a
	// swipe would, Enter or Space opens the trailing actions, and Escape closes.
	function onToggleKeyDown(item: SwipeableListItem, event: KeyboardEvent) {
		const openSide = openSideFor(item);
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			if (openSide === 'left') snapTo(item, null);
			else openFromKeyboard(item, 'right');
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			if (openSide === 'right') snapTo(item, null);
			else openFromKeyboard(item, 'left');
		} else if (event.key === 'Escape' && openSide) {
			event.preventDefault();
			snapTo(item, null);
		}
	}

	function onRailKeyDown(item: SwipeableListItem, event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		toggleEls.get(item.id)?.focus();
		snapTo(item, null);
	}
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet actionButton(
	item: SwipeableListItem,
	action: SwipeAction,
	side: SwipeSide,
	focusable: boolean
)}
	<button
		type="button"
		disabled={action.disabled}
		tabindex={focusable ? 0 : -1}
		aria-label={typeof action.label === 'string' ? action.label : undefined}
		onclick={() => handleAction(item, action, side)}
		class={cn(
			'group flex h-full shrink-0 items-center justify-center outline-none',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:pointer-events-none disabled:opacity-50',
			classNames?.action
		)}
		style="width: {actionWidth}px;"
	>
		<span
			class={cn(
				'grid h-9 w-9 place-items-center rounded-full transition-[background-color,color,transform] duration-150 group-hover:bg-background group-active:scale-95',
				ACTION_TONE_CLASS[action.tone ?? 'neutral']
			)}
		>
			{@render action.icon()}
		</span>
		<span class="sr-only">{@render nodeOrText(action.label)}</span>
	</button>
{/snippet}

{#snippet defaultContent(item: SwipeableListItem)}
	<div class="flex min-w-0 items-center gap-3">
		{#if item.leading}
			<div class={cn('shrink-0', classNames?.leading)}>{@render item.leading()}</div>
		{/if}
		<div class={cn('min-w-0 flex-1', classNames?.content)}>
			{#if item.title}
				<div class={cn('truncate text-sm font-medium text-foreground', classNames?.title)}>
					{@render nodeOrText(item.title)}
				</div>
			{/if}
			{#if item.description}
				<div
					class={cn('mt-0.5 truncate text-xs text-muted-foreground', classNames?.description)}
				>
					{@render nodeOrText(item.description)}
				</div>
			{/if}
		</div>
		{#if item.meta}
			<div class={cn('shrink-0 text-xs font-medium text-muted-foreground', classNames?.meta)}>
				{@render nodeOrText(item.meta)}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet row(item: SwipeableListItem)}
	{@const motion = rowMotion(item)}
	{@const openSide = openSideFor(item)}
	{@const leftWidth = leftWidthOf(item)}
	{@const rightWidth = rightWidthOf(item)}
	{@const hasActions = leftWidth > 0 || rightWidth > 0}
	{@const railId = railIdFor(item.id)}
	<div
		class={cn(
			'relative isolate overflow-hidden rounded-2xl bg-muted',
			item.disabled && 'opacity-60',
			classNames?.item
		)}
	>
		<div
			use:registerRail={item.id}
			id={railId}
			aria-hidden={!openSide || undefined}
			inert={!openSide}
			onkeydown={(event) => onRailKeyDown(item, event)}
			class={cn('absolute inset-0 z-0 flex overflow-hidden rounded-2xl', classNames?.rail)}
		>
			<div data-side="left" class="flex h-full overflow-hidden rounded-l-2xl">
				{#each item.leftActions ?? [] as action (action.id)}
					{@render actionButton(item, action, 'left', openSide === 'left')}
				{/each}
			</div>
			<div data-side="right" class="ml-auto flex h-full overflow-hidden rounded-r-2xl">
				{#each item.rightActions ?? [] as action (action.id)}
					{@render actionButton(item, action, 'right', openSide === 'right')}
				{/each}
			</div>
		</div>

		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			use:registerSurface={item.id}
			onpointerdown={(event) => onSurfacePointerDown(item, event)}
			onpointermove={(event) => onSurfacePointerMove(item, event)}
			onpointerup={(event) => endDrag(item, false, event)}
			onpointercancel={(event) => endDrag(item, true, event)}
			style="transform: translateX({motion.x.current}px);"
			class={cn(
				// `touch-pan-y`, not `touch-none`: the row owns the horizontal
				// swipe, the page keeps the vertical scroll through it.
				'relative z-10 min-h-[72px] cursor-grab touch-pan-y rounded-2xl border border-border bg-card px-4 py-3 shadow-sm active:cursor-grabbing',
				// The swipe is the row's, but what it carries is the consumer's:
				// selection is only suppressed where the platform runs its own press
				// gestures, so a mouse can still select and copy the row's text.
				TOUCH_GESTURE_CONTENT_CLASS,
				classNames?.surface
			)}
		>
			{#if renderItem}
				{@render renderItem(item)}
			{:else if item.content}
				{@render item.content()}
			{:else}
				{@render defaultContent(item)}
			{/if}
			{#if hasActions && !item.disabled}
				<!-- Only visible while focused from the keyboard; pointers swipe. -->
				<button
					use:registerToggle={item.id}
					type="button"
					aria-label={typeof item.title === 'string'
						? t('actionsFor', { title: item.title })
						: t('showActions')}
					aria-expanded={openSide !== null}
					aria-controls={railId}
					onclick={() =>
						openSide
							? snapTo(item, null)
							: openFromKeyboard(item, rightWidth > 0 ? 'right' : 'left')}
					onkeydown={(event) => onToggleKeyDown(item, event)}
					class={cn(
						'sr-only grid place-items-center rounded-full bg-muted text-muted-foreground outline-none',
						'focus-visible:not-sr-only focus-visible:absolute focus-visible:top-1/2 focus-visible:right-3 focus-visible:h-8 focus-visible:w-8 focus-visible:-translate-y-1/2 focus-visible:ring-2 focus-visible:ring-ring'
					)}
				>
					<Ellipsis aria-hidden class="h-4 w-4" />
				</button>
			{/if}
		</div>
	</div>
{/snippet}

<div class={cn('flex w-full flex-col gap-2', className, classNames?.root)}>
	{#each items as item (item.id)}
		{@render row(item)}
	{/each}
</div>
