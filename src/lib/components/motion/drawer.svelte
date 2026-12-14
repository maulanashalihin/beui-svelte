<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const drawerMessages = {
		close: 'Close'
	};

	export type DrawerMessages = typeof drawerMessages;

	export interface DrawerProps {
		/** Whether the drawer is shown (`bind:open` for controlled use). */
		open?: boolean;
		/** Called with false when the backdrop, Escape or a swipe closes the drawer. */
		onOpenChange?: (open: boolean) => void;
		/** Edge of the viewport the panel slides in from. Default: "right" */
		side?: 'left' | 'right';
		children?: Snippet;
		/** Class for the panel surface. */
		class?: string;
		/** Class for the backdrop. */
		backdropClass?: string;
		/** Accessible name for the dialog panel. */
		ariaLabel?: string;
		/**
		 * Close when the backdrop is clicked, Escape is pressed, or the panel is
		 * swiped toward its edge. Default true. Mark content that must keep its own
		 * horizontal gestures with `data-drawer-no-drag`.
		 */
		dismissable?: boolean;
		/** Override any built-in string. */
		labels?: Partial<DrawerMessages>;
	}

	// A swipe never starts on something the finger is using.
	const NO_DRAG =
		"input, textarea, select, [contenteditable='true'], [role='slider'], [data-drawer-no-drag]";
	// A flick this fast (px/s) toward the edge closes it, however short.
	const FLING = 500;
	// Or a drag past this share of the panel's width.
	const DISMISS_SHARE = 0.35;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicBezier, easeOut } from '../../easing';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { capturePointer, releasePointer } from '../../touch';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		onOpenChange,
		side = 'right',
		children,
		class: className,
		backdropClass,
		ariaLabel,
		dismissable = true,
		labels
	}: DrawerProps = $props();

	const t = useMessages('drawer', drawerMessages, () => labels);
	const reduceHook = useReducedMotion();

	let internalOpen = $state(false);
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const presence = usePresence(
		() => open,
		() => (reduceHook.current ? 180 : 330)
	);

	let panelEl = $state<HTMLDivElement | null>(null);

	// Focus moves into the panel on open, Tab stays inside it, and focus returns
	// to the opener on close.
	useFocusTrap(
		() => open,
		() => panelEl,
		{ onEscape: () => { if (dismissable) setOpen(false); } }
	);
	useScrollLock(() => open);

	// The iOS sheet curve: one clean deceleration in (0.45s), and a shorter
	// one out (0.3s), so the panel leaves faster than it arrives.
	const drawerEase = cubicBezier(0.32, 0.72, 0, 1);
	const panelProg = new Tween(0, { duration: 450, easing: drawerEase });
	const backdropProg = new Tween(0, { duration: 250, easing: easeOut });
	const dragTween = new Tween(0, { duration: 450, easing: drawerEase });

	$effect(() => {
		const isOpen = open;
		const reduce = reduceHook.current;
		if (isOpen) {
			void panelProg.set(1, { duration: reduce ? 200 : 450, easing: reduce ? easeOut : drawerEase });
			void backdropProg.set(1, { duration: reduce ? 200 : 250, easing: easeOut });
		} else {
			void panelProg.set(0, { duration: reduce ? 150 : 300, easing: reduce ? easeOut : drawerEase });
			void backdropProg.set(0, { duration: 200, easing: easeOut });
		}
	});

	// Swipe toward the edge to close. Only a finger or pen swipes the panel
	// shut; a mouse drag over it selects text. Toward the page the panel
	// meets friction (0.04×) instead of a wall, and a short swipe springs back.
	interface DragSample {
		x: number;
		t: number;
	}
	let dragArmed = false;
	let dragging = $state(false);
	let dragPointerId: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragSamples: DragSample[] = [];

	const towardSign = $derived(side === 'right' ? 1 : -1);
	const offscreenPct = $derived(side === 'right' ? 100 : -100);

	function dragVelocityX() {
		const now = dragSamples[dragSamples.length - 1];
		if (!now) return 0;
		const start = dragSamples.find((sample) => now.t - sample.t <= 100) ?? dragSamples[0];
		const dt = (now.t - start.t) / 1000;
		if (dt <= 0) return 0;
		return (now.x - start.x) / dt;
	}

	function onPanelPointerDown(event: PointerEvent) {
		// A swipe never starts on something the finger is using.
		if (!dismissable || !open || event.pointerType === 'mouse') return;
		if ((event.target as Element).closest(NO_DRAG)) return;
		dragArmed = true;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragSamples = [{ x: event.clientX, t: performance.now() }];
	}

	function onPanelPointerMove(event: PointerEvent) {
		if (!dragArmed || event.pointerId !== dragPointerId) return;
		const dx = event.clientX - dragStartX;
		const dy = event.clientY - dragStartY;
		if (!dragging) {
			// Engage only once the gesture is clearly sideways, so taps and
			// vertical scrolls (touch-pan-y) keep their native meaning and a
			// tap's click still lands on the control under it.
			if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
			dragging = true;
			if (panelEl) capturePointer(panelEl, event.pointerId);
		}
		const toward = dx * towardSign;
		const appliedToward = toward >= 0 ? toward : toward * 0.04;
		void dragTween.set(appliedToward * towardSign, { duration: 0 });
		const now = performance.now();
		dragSamples.push({ x: event.clientX, t: now });
		dragSamples = dragSamples.filter((sample) => now - sample.t <= 150);
	}

	function endSwipe(cancelled: boolean, upEvent?: PointerEvent) {
		if (!dragArmed && !dragging) return;
		if (upEvent && upEvent.pointerId === dragPointerId) {
			dragSamples.push({ x: upEvent.clientX, t: performance.now() });
		}
		const wasDragging = dragging;
		const pointerId = dragPointerId;
		dragArmed = false;
		dragging = false;
		dragPointerId = null;
		if (panelEl && pointerId !== null) releasePointer(panelEl, pointerId);
		if (!wasDragging) {
			dragSamples = [];
			return;
		}

		const lastX = dragSamples[dragSamples.length - 1]?.x ?? dragStartX;
		const distance = (cancelled ? 0 : lastX - dragStartX) * towardSign;
		const speed = (cancelled ? 0 : dragVelocityX()) * towardSign;
		dragSamples = [];
		const width = panelEl?.offsetWidth ?? 320;

		// A quick flick is enough; a slow drag has to go a third of the way.
		if (!cancelled && (speed > FLING || distance > width * DISMISS_SHARE)) {
			// Continue the exit tween from the dragged position.
			const draggedToward = untrack(() => dragTween.current) * towardSign;
			const start = 1 - Math.min(1, Math.max(0, draggedToward / width));
			void dragTween.set(0, { duration: 0 });
			void panelProg.set(start, { duration: 0 });
			setOpen(false);
		} else {
			void dragTween.set(0, {
				duration: reduceHook.current ? 200 : 450,
				easing: reduceHook.current ? easeOut : drawerEase
			});
		}
	}

	const progress = $derived(Math.min(1, Math.max(0, panelProg.current)));
	const panelTransform = $derived.by(() => {
		const dragPx = dragTween.current;
		if (reduceHook.current) return `translateX(${dragPx}px)`;
		return `translateX(calc(${offscreenPct * (1 - progress)}% + ${dragPx}px))`;
	});
	const panelOpacity = $derived(reduceHook.current ? progress : 1);
</script>

<!-- Two fixed siblings, no wrapper: the backdrop spans the viewport edges but
	paints the scrim, and the panel is inset off one side and paints its own
	surface. Both hang off the presence gate, so interaction releases in the
	same commit that starts the exit rather than when it ends. -->
{#if presence.present}
	<button
		type="button"
		aria-label={t('close')}
		tabindex={-1}
		inert={!open}
		style="pointer-events: {open ? 'auto' : 'none'}; opacity: {backdropProg.current};"
		onclick={() => dismissable && setOpen(false)}
		class={cn(
			'fixed inset-0 z-50 h-full w-full cursor-default bg-black/40 backdrop-blur-sm',
			backdropClass
		)}
	></button>

	<div
		bind:this={panelEl}
		tabindex={-1}
		role="dialog"
		aria-modal="true"
		aria-label={ariaLabel}
		inert={!open}
		onpointerdown={onPanelPointerDown}
		onpointermove={onPanelPointerMove}
		onpointerup={(event) => endSwipe(false, event)}
		onpointercancel={(event) => endSwipe(true, event)}
		style="pointer-events: {open ? 'auto' : 'none'}; transform: {panelTransform}; opacity: {panelOpacity};"
		class={cn(
			// Vertical scrolling stays native; only a sideways swipe drags.
			'fixed inset-y-0 z-50 flex w-80 max-w-[85vw] touch-pan-y flex-col bg-background outline-none',
			'shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)]',
			// Only the corners facing the page are rounded; the edge against
			// the viewport stays square.
			side === 'right'
				? 'right-0 rounded-l-2xl border-l border-border'
				: 'left-0 rounded-r-2xl border-r border-border',
			className
		)}
	>
		{@render children?.()}
	</div>
{/if}
