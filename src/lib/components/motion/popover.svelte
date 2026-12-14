<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Spring as SpringType, Tween as TweenType } from 'svelte/motion';

	export type PopoverSide = 'top' | 'bottom';
	export type PopoverAlign = 'start' | 'center' | 'end';
	export type PopoverTriggerMode = 'click' | 'hover';

	export interface PopoverContextValue {
		open: boolean;
		setOpen: (open: boolean) => void;
		toggle: () => void;
		/** Open now (focus). */
		openHover: () => void;
		/** Open after a short intent delay (pointer). */
		openHoverSoon: () => void;
		scheduleClose: () => void;
		triggerMode: PopoverTriggerMode;
		side: PopoverSide;
		align: PopoverAlign;
		gap: number;
		panelRadius: number;
		gooStrength: number;
		reduce: boolean;
		gooId: string;
		contentId: string;
		progress: SpringType<number>;
		fade: TweenType<number>;
		/** The element the panel measures against. */
		triggerEl: HTMLElement | null;
		/** The panel element (for dismissal and focus restore). */
		contentEl: HTMLElement | null;
	}

	export const POPOVER_KEY = 'beui-popover';

	export interface PopoverProps {
		/** Whether the popover is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the popover starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** How the popover is summoned. Default "click". */
		trigger?: PopoverTriggerMode;
		/** Which side of the trigger the panel oozes out of. Default "bottom". */
		side?: PopoverSide;
		/** Alignment along the trigger's edge. Default "center". */
		align?: PopoverAlign;
		/** Gap between trigger and panel, in px - the length of the gooey neck. Default 14. */
		sideOffset?: number;
		/** Corner radius of the open panel, in px. Default 16. */
		panelRadius?: number;
		/** Blur radius feeding the goo filter - higher melts more. Default 8. */
		gooStrength?: number;
		/** Classes merged onto the wrapper around the trigger. */
		class?: string;
		children?: Snippet;
	}

	// This morph needs less bounce than layout motion: too much overshoot makes
	// the liquid neck balloon past the final panel edges.
	//
	// React springs these by visualDuration/bounce (open 0.30s/0.15, close
	// 0.21s/0.15). Svelte's Spring normalizes stiffness/damping to 0..1 in a
	// per-frame velocity model, so the pairs below are the same physics
	// converted: ω = 2π/visualDuration per second, ζ ≈ 0.52 for 15% overshoot,
	// k = (ω/60)², c = 2ζ(ω/60).
	const GOO_OPEN = { stiffness: 0.12, damping: 0.36 };
	const GOO_CLOSE = { stiffness: 0.25, damping: 0.52 };
	// A pointer crossing the trigger on its way elsewhere should not burst the
	// panel open; one that stops for a moment means it.
	const HOVER_OPEN_DELAY = 100;
	const HOVER_CLOSE_DELAY = 120;
</script>

<script lang="ts">
	import { onDestroy, setContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { createHoverGesture } from '../../hooks/use-hover-gesture';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		trigger = 'click',
		side = 'bottom',
		align = 'center',
		sideOffset = 14,
		panelRadius = 16,
		gooStrength = 8,
		class: className,
		children
	}: PopoverProps = $props();

	const reduceHook = useReducedMotion();
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const gooId = `beui-popover-goo-${uid}`;
	const contentId = `beui-popover-${uid}-content`;

	let rootEl = $state<HTMLDivElement | null>(null);
	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	// The goo morph value: 0 at the trigger pill, 1 at the full panel.
	const progress = new Spring(untrack(() => (openProp === undefined ? (defaultOpen ? 1 : 0) : 0)), {
		...GOO_OPEN
	});
	// The whole layer's opacity: 1 throughout the morph, faded under reduced motion.
	const fade = new Tween(1, { duration: 120, easing: easeOut });

	const rootHover = createHoverGesture();
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	let openTimer: ReturnType<typeof setTimeout> | null = null;

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	function cancelClose() {
		if (closeTimer) clearTimeout(closeTimer);
		closeTimer = null;
	}

	function cancelOpen() {
		if (openTimer) clearTimeout(openTimer);
		openTimer = null;
	}

	// Focus opens at once; it is deliberate.
	function openHover() {
		cancelClose();
		cancelOpen();
		setOpen(true);
	}

	// A pointer waits a beat first. Moving back onto an open panel just keeps it.
	function openHoverSoon() {
		cancelClose();
		if (open || openTimer) return;
		openTimer = setTimeout(() => {
			openTimer = null;
			setOpen(true);
		}, HOVER_OPEN_DELAY);
	}

	function scheduleClose() {
		cancelClose();
		cancelOpen();
		closeTimer = setTimeout(() => setOpen(false), HOVER_CLOSE_DELAY);
	}

	function toggle() {
		setOpen(!open);
	}

	onDestroy(() => {
		cancelClose();
		cancelOpen();
	});

	$effect(() => {
		const isOpen = open;
		if (!reduceHook.current) {
			void fade.set(1, { duration: 0, easing: easeOut });
			const params = isOpen ? GOO_OPEN : GOO_CLOSE;
			progress.stiffness = params.stiffness;
			progress.damping = params.damping;
			progress.target = isOpen ? 1 : 0;
			return;
		}
		// Reduced motion: the panel is at full size the whole time it shows, and
		// only its opacity moves. It folds away once it has faded out.
		if (isOpen) {
			// From fully closed, start transparent; mid-fade, carry on from there.
			if (untrack(() => progress.current) === 0) void fade.set(0, { duration: 0, easing: easeOut });
			void progress.set(1, { instant: true });
			void fade.set(1, { duration: 150, easing: easeOut });
			return;
		}
		void fade.set(0, { duration: 120, easing: easeOut }).then(() => {
			void progress.set(0, { instant: true });
		});
	});

	// The panel is a `role="dialog"` and goes inert the moment it closes, so
	// focus cannot be left sitting inside it: Escape hands it back to the
	// trigger, the way the ARIA dialog pattern asks. A pointer dismissal takes
	// the focus onward itself when it lands on something focusable - this only
	// catches the case where it would otherwise be stranded.
	function close() {
		setOpen(false);
		const focused = document.activeElement;
		const inPanel =
			focused instanceof HTMLElement &&
			Boolean(ctx.contentEl?.contains(focused));
		if (inPanel) ctx.triggerEl?.focus();
	}

	// The panel is portalled, so both trees participate in outside detection.
	// A hover trigger opens on tap as well now, so it needs the same outside
	// dismissal the click trigger always had.
	useDismiss({
		open: () => open,
		onDismiss: () => close(),
		isInside: (target) =>
			Boolean(rootEl?.contains(target)) || Boolean(ctx.contentEl?.contains(target))
	});

	const ctx = $state<PopoverContextValue>(
		untrack(() => ({
			open,
			setOpen,
			toggle,
			openHover,
			openHoverSoon,
			scheduleClose,
			triggerMode: trigger,
			side,
			align,
			gap: sideOffset,
			panelRadius,
			gooStrength,
			reduce: false,
			gooId,
			contentId,
			progress,
			fade,
			triggerEl: null,
			contentEl: null
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.triggerMode = trigger;
		ctx.side = side;
		ctx.align = align;
		ctx.gap = sideOffset;
		ctx.panelRadius = panelRadius;
		ctx.gooStrength = gooStrength;
		ctx.reduce = reduceHook.current;
	});

	setContext(POPOVER_KEY, ctx);

	// `onPointerEnter`/`onPointerLeave` rather than the mouse pair: a tap fires
	// compatibility mouseenter/mouseleave that carry no pointerType at all, and
	// they are what made the panel flicker open and shut under a finger.
	// Bookkeeping listeners attach imperatively: the root is a layout wrapper.
	$effect(() => {
		const el = rootEl;
		if (!el) return;
		el.addEventListener('pointerenter', onRootEnter);
		el.addEventListener('pointerleave', onRootLeave);
		return () => {
			el.removeEventListener('pointerenter', onRootEnter);
			el.removeEventListener('pointerleave', onRootLeave);
		};
	});

	function onRootEnter(event: PointerEvent) {
		if (trigger !== 'hover') return;
		if (rootHover.enter(event)) openHoverSoon();
	}

	function onRootLeave(event: PointerEvent) {
		if (trigger !== 'hover') return;
		if (rootHover.leave(event)) scheduleClose();
	}
</script>

<div bind:this={rootEl} class={cn('relative inline-flex isolate', className)}>
	{@render children?.()}
</div>
