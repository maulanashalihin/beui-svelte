<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface SortableListItemProps extends Omit<HTMLAttributes<HTMLLIElement>, 'class' | 'id'> {
		/** Identity of an item supplied to the root. Use it as the key too. */
		id: string;
		/** Classes merged onto the row element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, tick, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer } from '../../../touch';
	import { cn } from '../../../utils';
	import {
		SORTABLE_LIST_ITEM_KEY,
		useSortableListContext,
		type SortableListItemContextValue
	} from './context.svelte';

	let {
		id,
		class: className,
		children,
		style,
		...rest
	}: SortableListItemProps = $props();

	const ctx = useSortableListContext('SortableListItem');
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);

	const itemId = untrack(() => id);
	const itemLabel = untrack(() => ctx.labels.get(id));
	if (itemLabel === undefined)
		throw new Error(`SortableListItem ${itemId} is not present in the root items.`);

	let itemEl = $state<HTMLLIElement | null>(null);
	let dragDy = $state(0);
	let dropping = $state(false);

	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	// FLIP offset: where the row visually starts from after a reorder, gliding
	// to rest on the shared layout spring (React's `layout="position"`).
	const flipSpring = new Spring(0, layoutOpts);
	const scaleSpring = new Spring(1, layoutOpts);
	const dropTween = new Tween(0, { duration: 250, easing: easeOut });

	type DragSession = {
		id: number;
		startY: number;
		baseDy: number;
		flowTop0: number;
		groupTop: number;
		height: number;
		heights: Map<string, number>;
	};
	let dragSession: DragSession | null = null;

	const itemCtx = $state<SortableListItemContextValue>({
		id: itemId,
		label: itemLabel,
		dragging: false,
		startDrag,
		moveDrag,
		endDrag
	});
	setContext(SORTABLE_LIST_ITEM_KEY, itemCtx);

	const index = $derived(ctx.ids.indexOf(id));
	const positionInset = $derived(index + 1);
	const positionSize = $derived(ctx.ids.length);

	$effect(() => {
		const el = itemEl;
		if (!el) return;
		ctx.registerItem(id, el);
		return () => ctx.unregisterItem(id, el);
	});

	// Scale up a touch while dragging, like React's `whileDrag`.
	$effect(() => {
		const target = itemCtx.dragging && !reduce ? 1.025 : 1;
		if (reduce) void scaleSpring.set(1, { instant: true });
		else scaleSpring.target = target;
	});

	// FLIP: when the order changes under this row, start from where it was
	// visually and glide to its new slot.
	let previousFlowTop: number | null = null;
	$effect(() => {
		void index;
		const el = itemEl;
		if (!el) return;
		if (itemCtx.dragging) return;
		const flowTop = el.getBoundingClientRect().top - untrack(() => flipSpring.current);
		if (previousFlowTop !== null && !reduce) {
			const delta = previousFlowTop + untrack(() => flipSpring.current) - flowTop;
			if (Math.abs(delta) > 0.5) {
				flipSpring.set(delta, { instant: true });
				flipSpring.target = 0;
			}
		}
		previousFlowTop = flowTop;
	});

	function startDrag(event: PointerEvent, handleEl: HTMLElement) {
		const el = itemEl;
		if (!el || ctx.disabled || event.button !== 0) return;
		ctx.beginDrag();
		itemCtx.dragging = true;
		dropping = false;
		dragDy = 0;
		capturePointer(handleEl, event.pointerId);
		const rect = el.getBoundingClientRect();
		const heights = new Map<string, number>();
		for (const otherId of ctx.ids) {
			heights.set(otherId, ctx.itemEl(otherId)?.offsetHeight ?? el.offsetHeight);
		}
		const firstEl = ctx.itemEl(ctx.ids[0] ?? id);
		dragSession = {
			id: event.pointerId,
			startY: event.clientY,
			baseDy: 0,
			flowTop0: rect.top,
			groupTop: firstEl ? firstEl.getBoundingClientRect().top : rect.top,
			height: el.offsetHeight,
			heights
		};
	}

	async function moveDrag(event: PointerEvent) {
		const session = dragSession;
		const el = itemEl;
		if (!session || !el || session.id !== event.pointerId || !itemCtx.dragging) return;
		const rawDy = session.baseDy + (event.clientY - session.startY);
		dragDy = rawDy;
		const centerY = session.flowTop0 + rawDy + session.height / 2;

		// Slots stack the drag-start heights in the current order; the pointer
		// centre picks the nearest slot.
		const currentIds = ctx.ids;
		const currentIndex = currentIds.indexOf(id);
		if (currentIndex < 0) return;
		let top = session.groupTop;
		let target = currentIndex;
		let best = Infinity;
		currentIds.forEach((otherId, i) => {
			const h = session.heights.get(otherId) ?? session.height;
			const distance = Math.abs(top + h / 2 - centerY);
			if (distance < best) {
				best = distance;
				target = i;
			}
			top += h;
		});
		if (target === currentIndex) return;

		const rectBefore = el.getBoundingClientRect();
		const centerBefore = rectBefore.top + rectBefore.height / 2;
		const nextIds = [...currentIds];
		nextIds.splice(currentIndex, 1);
		nextIds.splice(target, 0, id);
		ctx.reorder(nextIds);
		await tick();
		if (dragSession !== session || !itemEl) return;
		// The row's flow slot just moved; shift the drag baseline so the visual
		// centre stays under the pointer (scale about the centre keeps it put).
		const rectAfter = itemEl.getBoundingClientRect();
		const flowCenter = rectAfter.top + rectAfter.height / 2 - dragDy;
		const nextDy = centerBefore - flowCenter;
		session.flowTop0 = flowCenter - session.height / 2;
		session.baseDy = nextDy;
		session.startY = event.clientY;
		dragDy = nextDy;
	}

	function endDrag(event: PointerEvent, cancelled: boolean) {
		void cancelled;
		const session = dragSession;
		if (!session || session.id !== event.pointerId) return;
		dragSession = null;
		if (event.currentTarget instanceof Element) {
			releasePointer(event.currentTarget, event.pointerId);
		}
		const landedDy = dragDy;
		itemCtx.dragging = false;
		ctx.finishDrag(id);
		if (itemEl) {
			const rect = itemEl.getBoundingClientRect();
			previousFlowTop = rect.top + rect.height / 2 - landedDy - session.height / 2;
		}
		if (reduce) {
			dragDy = 0;
			dropping = false;
			return;
		}
		dropping = true;
		dragDy = 0;
		void dropTween.set(landedDy, { duration: 0 });
		void dropTween.set(0, { duration: 250, easing: easeOut }).then(() => {
			dropping = false;
		});
	}

	const translateY = $derived(
		itemCtx.dragging ? dragDy : dropping ? dropTween.current : flipSpring.current
	);
	const transformStyle = $derived(
		`transform: translateY(${translateY}px) scale(${scaleSpring.current});`
	);
</script>

<li
	{...rest}
	bind:this={itemEl}
	aria-posinset={positionInset}
	aria-setsize={positionSize}
	class={cn(
		'relative flex items-center gap-3 rounded-2xl border border-border bg-background p-3',
		itemCtx.dragging && 'shadow-lg',
		ctx.itemClassName,
		className
	)}
	style="{transformStyle} {itemCtx.dragging ? 'z-index: 2;' : ''} {style ?? ''}"
>
	{@render children?.()}
</li>
