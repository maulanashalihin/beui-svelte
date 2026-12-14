<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const bottomSheetMessages = {
		label: 'Bottom sheet',
		close: 'Close bottom sheet'
	};

	export type BottomSheetMessages = typeof bottomSheetMessages;

	export interface BottomSheetProps {
		/** Whether the sheet is open (`bind:open` for controlled use). */
		open?: boolean;
		/** Called with the new open state when the sheet is dismissed by drag, backdrop or Escape. */
		onOpenChange?: (open: boolean) => void;
		/** Heights (0-1 = fraction of viewport, or "auto"). First entry is default. */
		snapPoints?: (number | 'auto')[];
		/** Index into `snapPoints` the sheet opens at. Default: 0 */
		defaultSnap?: number;
		/** Heading at the top of the sheet, also its accessible name. */
		title?: string;
		/** Text under the title, also its accessible description. */
		description?: string;
		children?: Snippet;
		/** Classes merged onto the sheet panel. */
		class?: string;
		/** Min drag distance (px) past current snap to dismiss. Default: 120 */
		dismissThreshold?: number;
		/** Override any built-in string. */
		labels?: Partial<BottomSheetMessages>;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { EASE_DRAWER_CSS } from '../../ease-css';
	import { cubicBezier } from '../../easing';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useOnOpen } from '../../hooks/use-on-open.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../portal';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CONTENT_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		onOpenChange,
		snapPoints = [0.5, 0.92],
		defaultSnap = 0,
		title,
		description,
		children,
		class: className,
		dismissThreshold = 120,
		labels
	}: BottomSheetProps = $props();

	const t = useMessages('bottomSheet', bottomSheetMessages, () => labels);
	const reduceHook = useReducedMotion();

	let internalOpen = $state(false);
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const uid = untrack(() => `beui-bottom-sheet-${Math.random().toString(36).slice(2, 10)}`);
	const titleId = `${uid}-title`;
	const descriptionId = `${uid}-description`;

	const presence = usePresence(
		() => open,
		() => (reduceHook.current ? 200 : 520)
	);

	let sheetEl = $state<HTMLDivElement | null>(null);
	let snap = $state(untrack(() => defaultSnap));

	useOnOpen(
		() => open,
		() => {
			snap = defaultSnap;
		}
	);

	// Focus moves into the sheet on open, Tab stays inside it, and focus returns
	// to the opener on close.
	useFocusTrap(
		() => open,
		() => sheetEl,
		{ onEscape: () => setOpen(false) }
	);

	// Lock background scroll while open. `fixed` is the lock iOS Safari
	// actually holds under a touch drag; it restores the scroll position after.
	useScrollLock(() => open, { fixed: true });

	const safeSnap = $derived(Math.min(Math.max(snap, 0), snapPoints.length - 1));
	const snapValue = $derived(snapPoints[safeSnap]);

	// Vaul-style glide: a long, fully-damped tween reads smoother than a spring
	// on open — no settle/overshoot, just one clean decel. The same curve
	// drives the backdrop fade so surface and scrim move as one.
	const drawerEase = cubicBezier(0.32, 0.72, 0, 1);
	const sheetProg = new Tween(0, { duration: 500, easing: drawerEase });
	const dragTween = new Tween(0, { duration: 500, easing: drawerEase });

	$effect(() => {
		void sheetProg.set(open ? 1 : 0, {
			duration: reduceHook.current ? 180 : 500,
			easing: drawerEase
		});
	});

	// Drag-to-dismiss on the pill handle only, so the title and description
	// stay selectable. Pointer capture, velocity/fling and rubber-banding
	// mirror React's motion drag (elastic 0.02 up, 0.4 down, no momentum).
	interface DragSample {
		y: number;
		t: number;
	}
	let dragging = $state(false);
	let dragPointerId: number | null = null;
	let dragStartY = 0;
	let dragSamples: DragSample[] = [];
	let handleEl = $state<HTMLDivElement | null>(null);

	function dragVelocity() {
		const now = dragSamples[dragSamples.length - 1];
		if (!now) return 0;
		const windowStart = dragSamples.find((sample) => now.t - sample.t <= 100) ?? dragSamples[0];
		const dt = (now.t - windowStart.t) / 1000;
		if (dt <= 0) return 0;
		return (now.y - windowStart.y) / dt;
	}

	function onHandlePointerDown(event: PointerEvent) {
		if (!open || dragging) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragging = true;
		dragPointerId = event.pointerId;
		dragStartY = event.clientY;
		dragSamples = [{ y: event.clientY, t: performance.now() }];
		void dragTween.set(0, { duration: 0 });
		if (handleEl) capturePointer(handleEl, event.pointerId);
	}

	function onHandlePointerMove(event: PointerEvent) {
		if (!dragging || event.pointerId !== dragPointerId) return;
		const dy = event.clientY - dragStartY;
		// Rubber-band: a slow pull up barely moves the sheet at the top snap,
		// a pull down follows at 0.4× (React's dragElastic).
		void dragTween.set(dy >= 0 ? dy * 0.4 : dy * 0.02, { duration: 0 });
		const now = performance.now();
		dragSamples.push({ y: event.clientY, t: now });
		dragSamples = dragSamples.filter((sample) => now - sample.t <= 150);
	}

	function endDrag(cancelled: boolean, upEvent?: PointerEvent) {
		if (!dragging) return;
		if (upEvent && upEvent.pointerId === dragPointerId) {
			dragSamples.push({ y: upEvent.clientY, t: performance.now() });
		}
		const pointerId = dragPointerId;
		dragging = false;
		dragPointerId = null;
		if (handleEl && pointerId !== null) releasePointer(handleEl, pointerId);

		const velocity = cancelled ? 0 : dragVelocity();
		const offset = cancelled
			? 0
			: (dragSamples[dragSamples.length - 1]?.y ?? dragStartY) - dragStartY;
		dragSamples = [];

		let dismiss = false;
		if (!cancelled) {
			// Strong downward fling or large drag → dismiss (or step down a snap).
			if (velocity > 600 || offset > dismissThreshold) {
				const smaller = snapPoints.map((_, i) => i).filter((i) => i < safeSnap);
				if (smaller.length && velocity < 800 && offset < dismissThreshold * 1.6) {
					snap = smaller[smaller.length - 1];
				} else {
					dismiss = true;
				}
			} else if (velocity < -500) {
				// Strong upward fling → next snap.
				snap = Math.min(snapPoints.length - 1, safeSnap + 1);
			} else {
				// Otherwise snap to nearest by current offset.
				if (offset > 80 && safeSnap > 0) snap = safeSnap - 1;
				else if (offset < -80 && safeSnap < snapPoints.length - 1) snap = safeSnap + 1;
			}
		}

		if (dismiss) {
			// Continue the exit tween from the dragged position instead of
			// snapping back to the top edge first.
			const heightPx = sheetEl?.offsetHeight ?? 0;
			const draggedPx = untrack(() => dragTween.current);
			const start = heightPx > 0 ? 1 - Math.min(1, Math.max(0, draggedPx / heightPx)) : 0;
			void dragTween.set(0, { duration: 0 });
			void sheetProg.set(start, { duration: 0 });
			setOpen(false);
		} else {
			void dragTween.set(0, {
				duration: reduceHook.current ? 180 : 500,
				easing: drawerEase
			});
		}
	}

	const progress = $derived(Math.min(1, Math.max(0, sheetProg.current)));
	const sheetTransform = $derived.by(() => {
		const dragPx = dragTween.current;
		if (reduceHook.current) return `translateY(${dragPx}px)`;
		return `translateY(calc(${(1 - progress) * 100}% + ${dragPx}px))`;
	});
	const sheetOpacity = $derived(reduceHook.current ? progress : 1);
	const heightStyle = $derived.by(() => {
		const base =
			snapValue === 'auto' ? 'max-height: 92vh;' : `height: ${snapValue * 100}vh;`;
		const glide =
			!dragging && !reduceHook.current ? ` transition: height 500ms ${EASE_DRAWER_CSS};` : '';
		return base + glide;
	});
</script>

<!-- Portal to <body>: an ancestor with backdrop-filter or transform becomes
	the containing block for fixed descendants. Two fixed siblings, no wrapper:
	the scrim spans the viewport edges but carries a colour, and the sheet is
	pinned to the bottom. Both hang off the presence gate, so interaction
	releases in the same commit that starts the exit. -->
{#if presence.present}
	<div use:portal class="contents">
		<button
			type="button"
			aria-label={t('close')}
			tabindex={-1}
			inert={!open}
			style="pointer-events: {open ? 'auto' : 'none'}; opacity: {progress};"
			onclick={() => setOpen(false)}
			class="pointer-events-auto fixed inset-0 z-50 bg-background/40 backdrop-blur-sm"
		></button>

		<div
			bind:this={sheetEl}
			role="dialog"
			aria-modal="true"
			tabindex={-1}
			aria-labelledby={title ? titleId : undefined}
			aria-describedby={description ? descriptionId : undefined}
			aria-label={title ? undefined : t('label')}
			inert={!open}
			style="pointer-events: {open
				? 'auto'
				: 'none'}; transform: {sheetTransform}; opacity: {sheetOpacity}; {heightStyle}"
			class={cn(
				'pointer-events-auto fixed right-0 bottom-0 left-0 z-50 mx-auto flex max-w-2xl flex-col overflow-hidden rounded-t-2xl outline-none will-change-transform',
				'border border-border bg-background shadow-xl',
				className
			)}
		>
			<div class="flex flex-col items-center px-4 pt-3 pb-2">
				<!-- Drag only the pill so the title and description stay selectable. -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					bind:this={handleEl}
					onpointerdown={onHandlePointerDown}
					onpointermove={onHandlePointerMove}
					onpointerup={(event) => endDrag(false, event)}
					onpointercancel={(event) => endDrag(true, event)}
					class={cn(
						'flex cursor-grab touch-none items-center justify-center py-1 active:cursor-grabbing',
						TOUCH_GESTURE_CONTENT_CLASS
					)}
				>
					<div class="h-1.5 w-10 rounded-full bg-muted-foreground/40"></div>
				</div>
				{#if title || description}
					<div class="mt-2 w-full">
						{#if title}
							<h2 id={titleId} class="text-base font-medium text-foreground">{title}</h2>
						{/if}
						{#if description}
							<p id={descriptionId} class="mt-0.5 text-sm text-muted-foreground">
								{description}
							</p>
						{/if}
					</div>
				{/if}
			</div>
			<!-- overscroll-contain stops boundary scrolls from chaining to the page. -->
			<div class="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
				{@render children?.()}
			</div>
		</div>
	</div>
{/if}
