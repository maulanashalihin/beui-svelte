<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const morphingTabsMessages = {
		label: 'Tabs',
		close: 'Close {label}'
	};

	export type MorphingTabsMessages = typeof morphingTabsMessages;

	export type MorphingTabsItem = {
		/** Unique key for the tab, used in `value` and the order. */
		id: string;
		/** Text shown in the tab and used in its close button's name. */
		label: string;
		/** Icon shown before the label. */
		icon?: Snippet;
		/** Panel content shown while this tab is active. */
		content: Snippet;
		/** Blocks selecting and reordering this tab. */
		disabled?: boolean;
	};

	export type MorphingTabsClassNames = {
		/** Classes for the outer wrapper. */
		root?: string;
		/** Classes for the bar that holds the tabs. */
		rail?: string;
		/** Classes for each tab button. */
		tab?: string;
		/** Classes for the shaped surface behind the active tab. */
		activeTab?: string;
		/** Classes for the wrapper around each tab icon. */
		icon?: string;
		/** Classes for each tab label. */
		label?: string;
		/** Classes for each close button, shown when `onClose` is set. */
		close?: string;
		/** Classes for the panel under the tabs. */
		content?: string;
	};

	export interface MorphingTabsProps {
		/** Tabs to show, each with an id, label and panel content. */
		items: MorphingTabsItem[];
		/** The active tab id, for controlled use (`bind:value`). */
		value?: string | null;
		/** The initial tab id when uncontrolled. Defaults to the first enabled tab. */
		defaultValue?: string | null;
		/** Called with the tab id, or `null` when none is left, when the active tab changes. */
		onValueChange?: (id: string | null) => void;
		/** Called once after a pointer drag or keyboard reorder completes. */
		onOrderChange?: (ids: string[]) => void;
		/** Enables the close affordance on every tab when provided. */
		onClose?: (id: string) => void;
		/** Accessible name for the tab list. Default: "Tabs" */
		ariaLabel?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each part: root, rail, tab, active tab, icon, label, close and content. */
		classNames?: MorphingTabsClassNames;
		/** Override any built-in string. */
		labels?: Partial<MorphingTabsMessages>;
	}

	const DRAG_THRESHOLD = 5;
	// The design width of a tab, and the narrowest it may shrink to before the
	// label stops reading. See `tabWidth` below.
	const MAX_TAB_WIDTH = 176;
	const MIN_TAB_WIDTH = 96;
	const TAB_HEIGHT = 56;
	const TAB_TOP = 24;
	const TAB_RADIUS = 24;
	export const RAIL_HEIGHT = 80;
	export const SURFACE_INSET = 16;
	const LIQUID_JOIN = 24;
	export const PANEL_RADIUS = 28;

	// SPRING_GLIDE (stiffness 700, damping 50, mass 0.5) in Svelte's per-frame
	// spring model - see morphing-tabs-tab.svelte.
	const GLIDE_SPRING = { stiffness: 0.389, damping: 1 };

	export function sameOrder(a: string[], b: string[]) {
		return a.length === b.length && a.every((id, index) => id === b[index]);
	}

	function safeId(value: string) {
		return value.replace(/[^a-zA-Z0-9_-]/g, '-');
	}

	function moveItem(order: string[], from: number, to: number) {
		if (from === to) return order.slice();
		const next = order.slice();
		const [item] = next.splice(from, 1);
		next.splice(to, 0, item);
		return next;
	}

	export function liquidTabPath(
		tabLeft: number,
		surfaceWidth: number,
		tabWidth: number
	) {
		const panelLeft = SURFACE_INSET;
		const panelRight = surfaceWidth - SURFACE_INSET;
		const left = Math.max(panelLeft, Math.min(panelRight - tabWidth, tabLeft));
		const right = left + tabWidth;
		const top = RAIL_HEIGHT - TAB_HEIGHT;
		const bottom = RAIL_HEIGHT;
		const leftJoin = Math.max(panelLeft, left - LIQUID_JOIN);
		const rightJoin = Math.min(panelRight, right + LIQUID_JOIN);
		const leftDepth = Math.min(LIQUID_JOIN, left - leftJoin);
		const rightDepth = Math.min(LIQUID_JOIN, rightJoin - right);
		const leftControl = leftDepth * 0.55;
		const rightControl = rightDepth * 0.55;
		const leftPanelRadius = Math.min(PANEL_RADIUS, leftJoin - panelLeft);
		const rightPanelRadius = Math.min(PANEL_RADIUS, panelRight - rightJoin);

		return [
			`M${panelLeft} ${bottom + PANEL_RADIUS}`,
			`V${bottom + leftPanelRadius}`,
			`Q${panelLeft} ${bottom} ${panelLeft + leftPanelRadius} ${bottom}`,
			`H${leftJoin}`,
			`C${leftJoin + leftControl} ${bottom} ${left} ${bottom - leftDepth + leftControl} ${left} ${bottom - leftDepth}`,
			`V${top + TAB_RADIUS}`,
			`Q${left} ${top} ${left + TAB_RADIUS} ${top}`,
			`H${right - TAB_RADIUS}`,
			`Q${right} ${top} ${right} ${top + TAB_RADIUS}`,
			`V${bottom - rightDepth}`,
			`C${right} ${bottom - rightDepth + rightControl} ${rightJoin - rightControl} ${bottom} ${rightJoin} ${bottom}`,
			`H${panelRight - rightPanelRadius}`,
			`Q${panelRight} ${bottom} ${panelRight} ${bottom + rightPanelRadius}`,
			`V${bottom + PANEL_RADIUS}`,
			'Z'
		].join(' ');
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { TOUCH_GESTURE_CLASS, capturePointer } from '../../touch';
	import { cn } from '../../utils';
	import MorphingTabsTab from './morphing-tabs-tab.svelte';

	type DragSession = {
		id: string;
		pointerId: number;
		originX: number;
		startLeft: number;
		startIndex: number;
		targetIndex: number;
		moved: boolean;
		finishing: boolean;
		startOrder: string[];
		slotLefts: number[];
	};

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		onOrderChange,
		onClose,
		ariaLabel,
		class: className,
		classNames,
		labels
	}: MorphingTabsProps = $props();

	const t = useMessages('morphingTabs', morphingTabsMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));

	const itemIds = $derived(items.map((item) => item.id));
	const itemMap = $derived(new Map(items.map((item) => [item.id, item])));

	let order = $state<string[]>(untrack(() => itemIds));
	let orderRef: string[] = untrack(() => order);

	let internalValue = $state<string | null>(
		untrack(
			() =>
				defaultValue ??
				items.find((item) => !item.disabled)?.id ??
				itemIds[0] ??
				null
		)
	);
	const controlled = $derived(valueProp !== undefined);
	const currentValue = $derived(controlled ? (valueProp ?? null) : internalValue);

	$effect(() => {
		const ids = itemIds;
		const next = untrack(() => {
			const available = new Set(ids);
			const retained = order.filter((id) => available.has(id));
			const retainedSet = new Set(retained);
			const added = ids.filter((id) => !retainedSet.has(id));
			return [...retained, ...added];
		});
		if (!sameOrder(untrack(() => order), next)) {
			order = next;
			orderRef = next;
		}
	});

	const orderedItems = $derived(
		order.flatMap((id) => {
			const item = itemMap.get(id);
			return item ? [item] : [];
		})
	);

	const firstEnabledItem = $derived(
		orderedItems.find((item) => !item.disabled) ?? orderedItems[0] ?? null
	);
	const currentItem = $derived(
		currentValue ? itemMap.get(currentValue) : undefined
	);
	const activeItem = $derived(
		currentItem && !currentItem.disabled ? currentItem : firstEnabledItem
	);
	const activeId = $derived(activeItem?.id ?? null);

	let rootEl = $state<HTMLDivElement | null>(null);
	let railEl = $state<HTMLDivElement | null>(null);
	const tabPositions = new Map<string, Spring<number>>();
	let dragRef: DragSession | null = null;
	let dragToken: object | null = null;
	let surfaceWidth = $state(0);
	let tabGap = $state(12);
	let draggingId = $state<string | null>(null);
	let dragTargetIndex = $state(-1);
	const dragLeftSpring = new Spring(SURFACE_INSET, { ...GLIDE_SPRING });
	const surfaceLeftSpring = new Spring(SURFACE_INSET, { ...GLIDE_SPRING });

	$effect(() => {
		const root = rootEl;
		const rail = railEl;
		if (!root || !rail) return;
		const measure = () => {
			surfaceWidth = root.clientWidth;
			const nextGap = Number.parseFloat(getComputedStyle(rail).columnGap);
			if (Number.isFinite(nextGap)) tabGap = nextGap;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(root);
		return () => observer.disconnect();
	});

	function setActive(id: string | null) {
		if (id && itemMap.get(id)?.disabled) return;
		if (!controlled) internalValue = id;
		else valueProp = id;
		onValueChange?.(id);
	}

	$effect(() => {
		if (currentItem && !currentItem.disabled) return;
		if (firstEnabledItem && firstEnabledItem.id !== currentValue) {
			setActive(firstEnabledItem.id);
		}
	});

	// The rail cannot scroll: the liquid surface is one continuous shape spanning
	// the panel, so its notch has to stay over the tab that cut it. Slots narrow
	// to fit the panel instead, in that order of sacrifice:
	//   1. the design width, down to a floor where a truncated label still reads;
	//   2. the gap between slots, so the floor survives one panel narrower;
	//   3. the floor itself - a cramped tab is still tappable, a clipped one is
	//      not reachable at all.
	// Every tier fits inside the panel by construction, so no tab is ever cut off
	// and the notch never has to be clamped away from the tab that cut it.
	const tabSizing = $derived.by(() => {
		const count = order.length;
		if (!surfaceWidth || count === 0) {
			return { tabWidth: MAX_TAB_WIDTH, slotGap: tabGap };
		}
		const inner = surfaceWidth - SURFACE_INSET * 2;
		const widthAt = (gap: number) => Math.floor((inner - gap * (count - 1)) / count);

		if (widthAt(tabGap) >= MIN_TAB_WIDTH) {
			return {
				tabWidth: Math.min(MAX_TAB_WIDTH, widthAt(tabGap)),
				slotGap: tabGap
			};
		}
		if (count > 1 && widthAt(0) >= MIN_TAB_WIDTH) {
			const gap = Math.floor((inner - MIN_TAB_WIDTH * count) / (count - 1));
			return { tabWidth: MIN_TAB_WIDTH, slotGap: Math.max(0, gap) };
		}
		return { tabWidth: Math.max(0, widthAt(0)), slotGap: 0 };
	});
	const tabWidth = $derived(tabSizing.tabWidth);
	const slotGap = $derived(tabSizing.slotGap);

	const slotLefts = $derived(
		order.map((_, index) => SURFACE_INSET + index * (tabWidth + slotGap))
	);

	const dragStartIndex = $derived(draggingId ? order.indexOf(draggingId) : -1);

	function visualIndexFor(index: number) {
		if (dragStartIndex < 0 || dragTargetIndex < 0) return index;
		if (index === dragStartIndex) return dragTargetIndex;

		if (
			dragTargetIndex > dragStartIndex &&
			index > dragStartIndex &&
			index <= dragTargetIndex
		) {
			return index - 1;
		}
		if (
			dragTargetIndex < dragStartIndex &&
			index >= dragTargetIndex &&
			index < dragStartIndex
		) {
			return index + 1;
		}
		return index;
	}

	const activeOrderIndex = $derived(activeId ? order.indexOf(activeId) : -1);
	const activeVisualIndex = $derived(
		activeOrderIndex < 0 ? -1 : visualIndexFor(activeOrderIndex)
	);

	// The surface spring chases the active tab's slot; while a drag is in
	// flight the tab components drive the path instead.
	$effect(() => {
		const id = activeId;
		const visual = activeVisualIndex;
		const drag = draggingId;
		void slotLefts;
		if (!id || visual < 0 || id === drag || slotLefts[visual] === undefined) return;
		if (drag) return;
		if (reduce) void surfaceLeftSpring.set(slotLefts[visual], { instant: true });
		else surfaceLeftSpring.target = slotLefts[visual];
	});

	function commitOrder(next: string[], notify: boolean) {
		orderRef = next;
		if (!sameOrder(order, next)) order = next;
		if (notify) onOrderChange?.(next);
	}

	function registerPosition(id: string, position: Spring<number> | null) {
		if (position) tabPositions.set(id, position);
		else tabPositions.delete(id);
	}

	function startDrag(id: string, event: PointerEvent) {
		if (event.button !== 0 || itemMap.get(id)?.disabled || dragRef) {
			return;
		}

		const startIndex = orderRef.indexOf(id);
		if (startIndex < 0) return;
		const capturedSlots = orderRef.map(
			(_, index) => SURFACE_INSET + index * (tabWidth + slotGap)
		);
		const startLeft = capturedSlots[startIndex];

		dragToken = null;
		void dragLeftSpring.set(startLeft, { instant: true });
		dragRef = {
			id,
			pointerId: event.pointerId,
			originX: event.clientX,
			startLeft,
			startIndex,
			targetIndex: startIndex,
			moved: false,
			finishing: false,
			startOrder: orderRef.slice(),
			slotLefts: capturedSlots
		};
	}

	function moveDrag(event: PointerEvent) {
		const drag = dragRef;
		if (!drag || drag.finishing || drag.pointerId !== event.pointerId) return;

		const delta = event.clientX - drag.originX;
		if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD) return;
		event.preventDefault();

		if (!drag.moved) {
			drag.moved = true;
			capturePointer(event.currentTarget as Element, event.pointerId);
			if (drag.id === activeId) {
				void surfaceLeftSpring.set(drag.startLeft, { instant: true });
			}
			draggingId = drag.id;
			dragTargetIndex = drag.startIndex;
		}

		const slots = drag.slotLefts;
		const minLeft = slots[0];
		const maxLeft = slots[slots.length - 1];
		const visualLeft = Math.max(minLeft, Math.min(maxLeft, drag.startLeft + delta));
		let targetIndex = drag.startIndex;

		if (visualLeft >= drag.startLeft) {
			for (let index = drag.startIndex + 1; index < slots.length; index += 1) {
				if (visualLeft + tabWidth / 2 >= slots[index]) {
					targetIndex = index;
				}
			}
		} else {
			for (let index = drag.startIndex - 1; index >= 0; index -= 1) {
				if (visualLeft <= slots[index] + tabWidth / 2) {
					targetIndex = index;
				}
			}
		}

		void dragLeftSpring.set(visualLeft, { instant: true });
		if (targetIndex !== drag.targetIndex) {
			drag.targetIndex = targetIndex;
			dragTargetIndex = targetIndex;
		}
	}

	function waitTabsSettled(next: string[], drag: DragSession) {
		return new Promise<void>((resolve) => {
			const startedAt = performance.now();
			const check = () => {
				const settled = next.every((id, index) => {
					if (id === drag.id) return true;
					const position = tabPositions.get(id);
					if (!position) return true;
					return Math.abs(position.current - (drag.slotLefts[index] ?? 0)) < 0.5;
				});

				if (settled || performance.now() - startedAt > 500) {
					resolve();
					return;
				}
				requestAnimationFrame(check);
			};
			check();
		});
	}

	function finishDrag(pointerId: number) {
		const drag = dragRef;
		if (!drag || drag.pointerId !== pointerId || drag.finishing) return;

		if (!drag.moved) {
			dragRef = null;
			return;
		}

		drag.finishing = true;
		const targetLeft = drag.slotLefts[drag.targetIndex];
		const token = {};
		dragToken = token;
		const settlePromise = reduce
			? dragLeftSpring.set(targetLeft, { instant: true })
			: dragLeftSpring.set(targetLeft);

		void settlePromise
			.then(async () => {
				if (dragToken !== token) return;
				const next = moveItem(drag.startOrder, drag.startIndex, drag.targetIndex);

				if (!reduce) await waitTabsSettled(next, drag);

				if (dragToken !== token) return;
				if (drag.id === activeId) {
					void surfaceLeftSpring.set(targetLeft, { instant: true });
				} else if (activeId) {
					const activePosition = tabPositions.get(activeId);
					if (activePosition)
						void surfaceLeftSpring.set(activePosition.current, { instant: true });
				}
				const draggedPosition = tabPositions.get(drag.id);
				if (draggedPosition) void draggedPosition.set(targetLeft, { instant: true });
				dragToken = null;
				dragRef = null;
				commitOrder(next, !sameOrder(drag.startOrder, next));
				draggingId = null;
				dragTargetIndex = -1;
			})
			.catch(() => {
				// A retargeted spring rejects its predecessor; the newer drag
				// owns the finish.
			});
	}

	$effect(() => {
		const finishFromWindow = (event: PointerEvent) => {
			finishDrag(event.pointerId);
		};
		window.addEventListener('pointerup', finishFromWindow, true);
		window.addEventListener('pointercancel', finishFromWindow, true);
		return () => {
			window.removeEventListener('pointerup', finishFromWindow, true);
			window.removeEventListener('pointercancel', finishFromWindow, true);
		};
	});

	function moveBy(id: string, direction: -1 | 1) {
		const current = orderRef;
		const index = current.indexOf(id);
		const nextIndex = index + direction;
		if (
			index < 0 ||
			nextIndex < 0 ||
			nextIndex >= current.length ||
			itemMap.get(id)?.disabled
		) {
			return;
		}
		commitOrder(moveItem(current, index, nextIndex), true);
	}

	function handleTabKeyDown(id: string, event: KeyboardEvent) {
		const index = orderRef.indexOf(id);
		if (index < 0) return;

		if (
			event.altKey &&
			(event.key === 'ArrowLeft' || event.key === 'ArrowRight')
		) {
			event.preventDefault();
			moveBy(id, event.key === 'ArrowLeft' ? -1 : 1);
			return;
		}
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

		event.preventDefault();
		const direction = event.key === 'ArrowLeft' ? -1 : 1;
		const count = orderRef.length;
		let nextIndex = index;
		for (let step = 1; step < count; step++) {
			const candidate = (index + direction * step + count * step) % count;
			if (!itemMap.get(orderRef[candidate])?.disabled) {
				nextIndex = candidate;
				break;
			}
		}
		if (nextIndex === index) return;
		const nextId = orderRef[nextIndex];
		setActive(nextId);
		requestAnimationFrame(() => {
			document.getElementById(`${uid}-tab-${safeId(nextId)}`)?.focus();
		});
	}

	// Panel content: the entering panel rides a short ease-out rise while the
	// outgoing one tweens away faster, popped out of flow.
	const enterProg = new Tween(0, { duration: 220, easing: easeOut });
	const outProg = new Tween(1, { duration: 120, easing: easeOut });
	let outgoingId = $state<string | null>(null);

	let prevPanelId = untrack(() => activeId);
	$effect(() => {
		const cur = activeId;
		if (cur === prevPanelId) return;
		const prev = prevPanelId;
		prevPanelId = cur;
		if (cur) {
			void enterProg.set(0, { duration: 0 });
			void enterProg.set(1, { duration: reduce ? 120 : 220, easing: easeOut });
		}
		if (prev && prev !== cur) {
			outgoingId = prev;
			void outProg.set(1, { duration: 0 });
			void outProg.set(0, { duration: reduce ? 80 : 120, easing: easeOut });
			const timer = setTimeout(() => (outgoingId = null), 150);
			return () => clearTimeout(timer);
		}
	});

	const outgoingItem = $derived(
		outgoingId ? (itemMap.get(outgoingId) ?? null) : null
	);
	const showOutgoing = $derived(outgoingItem !== null && outgoingId !== activeId);

	const enterStyle = $derived.by(() => {
		const p = enterProg.current;
		if (reduce) return `opacity: ${p};`;
		return `opacity: ${p}; transform: translateY(${(1 - p) * 8}px); filter: blur(${(1 - p) * 6}px);`;
	});
	const exitStyle = $derived.by(() => {
		const p = outProg.current;
		if (reduce) return `opacity: ${p};`;
		return `opacity: ${p}; transform: translateY(${-(1 - p) * 5}px); filter: blur(${(1 - p) * 5}px);`;
	});
</script>

{#if orderedItems.length}
	<div
		bind:this={rootEl}
		class={cn(
			'relative isolate min-w-0 overflow-hidden rounded-[2rem] bg-[#292929] text-white',
			classNames?.root,
			className
		)}
	>
		<div class="relative h-20">
			<div
				bind:this={railEl}
				role="tablist"
				aria-label={ariaLabel ?? t('label')}
				aria-orientation="horizontal"
				class={cn('relative z-30 flex h-full gap-3 md:gap-4', classNames?.rail)}
			>
				{#each orderedItems as item, index (item.id)}
					{@const isActive = item.id === activeId}
					{@const isDragging = item.id === draggingId}
					{@const visualIndex = visualIndexFor(index)}
					{@const targetLeft = slotLefts[visualIndex] ?? SURFACE_INSET}
					{@const tabId = `${uid}-tab-${safeId(item.id)}`}
					<MorphingTabsTab
						id={item.id}
						{targetLeft}
						dragging={isDragging}
						dragLeft={dragLeftSpring.current}
						surfaceLeft={surfaceLeftSpring.current}
						{reduce}
						active={isActive}
						anyDragging={Boolean(draggingId)}
						{surfaceWidth}
						{tabWidth}
						surfaceClassName={classNames?.activeTab}
						zIndex={isDragging ? 30 : isActive ? 20 : 1}
						class={cn(
							// The drag is ours end to end, so iPadOS must not answer the
							// press with its callout or a native drag of the label.
							'group absolute left-0 top-0 flex touch-pan-y items-stretch',
							TOUCH_GESTURE_CLASS,
							item.disabled && 'cursor-not-allowed',
							isDragging ? 'cursor-grabbing' : 'cursor-grab'
						)}
						{registerPosition}
						onPointerDown={(event) => startDrag(item.id, event)}
						onPointerMove={moveDrag}
						onPointerUp={(event) => finishDrag(event.pointerId)}
						onPointerCancel={(event) => finishDrag(event.pointerId)}
						onLostPointerCapture={(event) => {
							// A touch is implicitly captured by whatever it landed on -
							// here the label inside the tab - so the moment the drag
							// takes the capture for the tab itself, that child *loses*
							// it, and the notification bubbles straight back up to this
							// handler. Ending the drag on it kills the gesture on the
							// frame it starts. Only the tab losing its own capture means
							// the platform took the pointer away. A mouse has no implicit
							// capture, which is why this only ever bit on a real finger.
							if (event.target !== event.currentTarget) return;
							finishDrag(event.pointerId);
						}}
					>
						<div
							style="width: {tabWidth}px; height: {TAB_HEIGHT}px; margin-top: {TAB_TOP}px;"
							class="relative flex items-stretch"
						>
							{#if !isActive}
								<span
									aria-hidden="true"
									class={cn(
										'absolute inset-x-0 bottom-2 top-0 rounded-[1.25rem] transition-colors duration-200',
										isDragging
											? 'bg-[#3a3a3a]'
											: 'bg-transparent group-hover:bg-white/[0.06]'
									)}
								></span>
							{/if}

							<button
								id={tabId}
								type="button"
								role="tab"
								aria-selected={isActive}
								aria-controls={`${uid}-panel`}
								aria-disabled={item.disabled || undefined}
								tabindex={isActive ? 0 : -1}
								disabled={item.disabled}
								onclick={() => {
									const drag = dragRef;
									if (drag?.id === item.id && drag.moved) return;
									setActive(item.id);
								}}
								onkeydown={(event) => handleTabKeyDown(item.id, event)}
								class={cn(
									'group relative z-10 flex h-full w-full min-w-0 items-center gap-2 overflow-hidden rounded-t-[1.5rem] px-3 text-left outline-none transition-colors',
									isActive
										? 'text-[#181818]'
										: 'pb-2 text-white/70 hover:text-white',
									classNames?.tab
								)}
							>
								<span
									aria-hidden="true"
									class={cn(
										'pointer-events-none absolute inset-x-1 top-1 opacity-0 transition-opacity group-focus-visible:opacity-100',
										isActive
											? 'bottom-0 rounded-t-[1.25rem] border-x-2 border-t-2 border-black/20'
											: 'bottom-2 rounded-[1rem] border-2 border-white/60'
									)}
								></span>
								{#if item.icon}
									<span
										aria-hidden="true"
										class={cn(
											'grid size-8 shrink-0 place-items-center',
											classNames?.icon
										)}
									>
										{@render item.icon()}
									</span>
								{/if}
								<span
									class={cn(
										'min-w-0 truncate whitespace-nowrap text-base font-medium leading-none tracking-[-0.025em]',
										classNames?.label
									)}
								>
									{item.label}
								</span>
							</button>

							{#if onClose}
								<button
									type="button"
									aria-label={t('close', { label: item.label })}
									onpointerdown={(event) => event.stopPropagation()}
									onclick={(event) => {
										event.stopPropagation();
										onClose(item.id);
									}}
									class={cn(
										'absolute right-2 top-1/2 z-20 grid size-6 -translate-y-1/2 place-items-center rounded-full text-[#9aa0a8] transition-colors hover:bg-black/[0.06] hover:text-[#4b5563] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current',
										!isActive &&
											'top-[calc(50%-4px)] text-white/45 hover:bg-white/[0.08] hover:text-white/80',
										classNames?.close
									)}
								>
									<X aria-hidden class="size-3.5 stroke-[1.5]" />
								</button>
							{/if}
						</div>
					</MorphingTabsTab>
				{/each}
			</div>
		</div>

		<div
			id={`${uid}-panel`}
			role="tabpanel"
			aria-labelledby={`${uid}-tab-${safeId(activeId ?? 'empty')}`}
			class={cn(
				'relative z-20 mx-4 min-h-64 overflow-hidden rounded-[1.75rem] bg-[#fafaf8] text-[#181818]',
				classNames?.content
			)}
		>
			{#if activeItem}
				{#key activeItem.id}
					<div style={enterStyle} class="min-h-64">
						{@render activeItem.content()}
					</div>
				{/key}
			{/if}
			{#if showOutgoing && outgoingItem}
				<div
					aria-hidden="true"
					inert
					style="{exitStyle} position: absolute; inset: 0;"
					class="min-h-64"
				>
					{@render outgoingItem.content()}
				</div>
			{/if}
		</div>
	</div>
{/if}
