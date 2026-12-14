<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { MorphAlign, MorphSide } from './popover-morph.svelte';

	export interface MorphPopoverSurfaceProps {
		/** Whether the panel is entering (true) or exiting (false) this session. */
		isPresent: boolean;
		children?: Snippet;
		/** Preferred side of the trigger. Flips when there is no room. Default: "bottom" */
		side?: MorphSide;
		/** Lines the panel up with the trigger's start or end edge. Default: "end" */
		align?: MorphAlign;
		/** Gap between trigger and panel, in px. Default 8. */
		sideOffset?: number;
		/** Panel corner radius, in px. Default 16 (rounded-2xl), like every floating panel. */
		radius?: number;
		/** Draw the surface shadow. Default true. */
		shadow?: boolean;
		/**
		 * Runs after the portalled surface is positioned and visible. Passing it
		 * hands focus to the caller: the panel then moves no focus on its own.
		 */
		onOpenAutoFocus?: (content: HTMLDivElement) => void;
		/**
		 * Element to focus when the trigger opens the panel by keyboard, as a
		 * getter (`() => myElement`). Defaults to the first focusable element in
		 * the panel, or the panel itself. A pointer open does not move focus.
		 * Ignored with `onOpenAutoFocus`.
		 */
		initialFocus?: () => HTMLElement | null | undefined;
		/** Classes merged onto the panel surface. */
		class?: string;
	}

	// Full-distance clip travel needs a shorter curve than SPRING_PANEL's slow
	// overdamped tail. React springs the entrance (duration 0.26, bounce 0 →
	// critically damped) and tweens the exit (0.2s ease-out). Svelte Spring
	// pairs below are the same physics in its 0..1 per-frame model:
	// k = (2π/(duration·60))², c = 2ζ·2π/(duration·60) with ζ = 1.
	const MORPH_ENTER = { stiffness: 0.16, damping: 0.81 };
	const MORPH_EXIT = { stiffness: 0.27, damping: 1 };

	// Keep the panel and content at their final size. An inset clip reveals the
	// nearest corner without scaling borders, shadows or keyboard-focus geometry.
	function clipAt(side: MorphSide, align: MorphAlign, radius: number, inset: number) {
		return `inset(${side === 'top' ? inset : 0}% ${align === 'start' ? inset : 0}% ${side === 'bottom' ? inset : 0}% ${align === 'end' ? inset : 0}% round ${radius}px)`;
	}

	const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { FOCUSABLE_SELECTOR } from '../../focusable';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';
	import { MORPH_POPOVER_KEY, type MorphPopoverContextValue } from './popover-morph.svelte';
	import { PopoverPositionTracker, type PortalLayout } from './popover-position';

	let {
		isPresent,
		children,
		side = 'bottom',
		align = 'end',
		sideOffset = 8,
		radius = 16,
		shadow = true,
		onOpenAutoFocus,
		initialFocus,
		class: className
	}: MorphPopoverSurfaceProps = $props();

	const ctx = getContext<MorphPopoverContextValue>(MORPH_POPOVER_KEY);
	if (!ctx) throw new Error('MorphPopoverSurface must be used within <MorphPopover>');

	const reduceHook = useReducedMotion();

	let contentEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.contentEl = contentEl;
		return () => {
			if (ctx.contentEl === contentEl) ctx.contentEl = null;
		};
	});

	let layout = $state<PortalLayout | null>(null);
	$effect(() => {
		void ctx.triggerEl;
		void ctx.rootEl;
		void contentEl;
		const active = isPresent;
		const tracker = new PopoverPositionTracker(
			() => ctx.triggerEl ?? ctx.rootEl,
			() => contentEl,
			(next) => {
				layout = next;
			}
		);
		tracker.start(active);
		return () => tracker.stop();
	});

	const place = $derived.by(() => {
		const preferredLeft = layout
			? align === 'end'
				? layout.trigger.left + layout.trigger.width - layout.content.width
				: layout.trigger.left
			: 0;
		// Keep larger compositions, such as calendars, inside the viewport. Prefer
		// the requested side, then use the roomier side when it cannot fit there.
		const gutter = 12;
		const below = layout
			? Math.max(
					0,
					window.innerHeight - layout.trigger.top - layout.trigger.height - sideOffset - gutter
				)
			: 0;
		const above = layout ? Math.max(0, layout.trigger.top - sideOffset - gutter) : 0;
		const requestedSpace = side === 'bottom' ? below : above;
		const otherSpace = side === 'bottom' ? above : below;
		const resolvedSide: MorphSide =
			layout && layout.content.height > requestedSpace && otherSpace > requestedSpace
				? side === 'bottom'
					? 'top'
					: 'bottom'
				: side;
		const availableHeight = resolvedSide === 'bottom' ? below : above;
		const left = layout
			? Math.max(
					gutter,
					Math.min(preferredLeft, window.innerWidth - layout.content.width - gutter)
				)
			: 0;
		const top = layout
			? resolvedSide === 'bottom'
				? layout.trigger.top + layout.trigger.height + sideOffset
				: Math.max(gutter, layout.trigger.top - layout.content.height - sideOffset)
			: 0;
		return { left, top, resolvedSide, availableHeight };
	});

	const progress = new Spring(0, { ...MORPH_ENTER });
	// Reduced motion has no travel, so a short fade carries the whole entrance
	// and exit on its own.
	const fade = new Tween(0, { duration: 120, easing: easeOut });
	const ready = $derived(layout !== null);

	$effect(() => {
		if (!ready) return;
		if (reduceHook.current) {
			void progress.set(1, { instant: true });
			void fade.set(isPresent ? 1 : 0, { duration: 120, easing: easeOut });
			return;
		}
		const params = isPresent ? MORPH_ENTER : MORPH_EXIT;
		progress.stiffness = params.stiffness;
		progress.damping = params.damping;
		progress.target = isPresent ? 1 : 0;
	});

	// Runs once per open session: reopening mid-exit keeps this surface.
	let focusedOnOpen = false;
	$effect(() => {
		if (!ready || !isPresent || focusedOnOpen || !contentEl) return;
		focusedOnOpen = true;
		onOpenAutoFocus?.(contentEl);
	});

	// The wrapper stays `visibility: hidden` until the first measurement, and
	// focus() inside a hidden subtree is silently ignored. So move focus in the
	// commit that makes the panel visible, not when it mounts. A CSS transition
	// on `visibility` can still hold the controls hidden for a moment after
	// that commit, so while focus rests on the panel or has not moved, each
	// such transition that ends tries the candidates again, until the user
	// presses a key or pointer. The effect runs once per open, so it reads the
	// caller's props through plain slots a tracking effect keeps fresh: a new
	// getter or callback passed mid-open must not tear down a pending retry.
	let initialFocusLatest = untrack(() => initialFocus);
	let callerFocusesLatest = untrack(() => onOpenAutoFocus !== undefined);
	$effect(() => {
		initialFocusLatest = initialFocus;
		callerFocusesLatest = onOpenAutoFocus !== undefined;
	});

	$effect(() => {
		if (!ready || !isPresent) return;
		if (!ctx.takeFocusOnOpen() || callerFocusesLatest) return;
		const panel = contentEl;
		const wrapper = panel?.parentElement;
		if (!panel || !wrapper) return;
		const from = document.activeElement;
		const unmoved = () =>
			document.activeElement === from || document.activeElement === panel;
		// The selector also matches elements focus() refuses: a hidden input, a
		// disabled button that carries a tabindex, anything under display: none.
		// Keep the first candidate that takes focus, else hold it on the panel.
		const focusFirst = () => {
			const candidates = [
				initialFocusLatest?.(),
				...panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
			];
			for (const candidate of candidates) {
				if (!candidate) continue;
				candidate.focus({ preventScroll: true });
				if (unmoved()) continue;
				// preventScroll keeps the page still, but it also stops the panel's
				// own scroll area from bringing a row below the fold into view.
				candidate.scrollIntoView?.({ block: 'nearest' });
				return true;
			}
			panel.focus({ preventScroll: true });
			return false;
		};
		if (focusFirst()) return;
		const retry = (event: TransitionEvent) => {
			if (event.propertyName !== 'visibility') return;
			if (!unmoved() || focusFirst()) stop();
		};
		const stop = () => {
			wrapper.removeEventListener('transitionend', retry);
			document.removeEventListener('keydown', stop, true);
			document.removeEventListener('pointerdown', stop, true);
		};
		wrapper.addEventListener('transitionend', retry);
		document.addEventListener('keydown', stop, true);
		document.addEventListener('pointerdown', stop, true);
		return stop;
	});

	const clipPath = $derived(
		reduceHook.current
			? undefined
			: clipAt(place.resolvedSide, align, radius, 92 * (1 - progress.current))
	);
	const opacity = $derived(reduceHook.current ? fade.current : clamp01(progress.current / 0.15));
</script>

<div
	data-morph-popover-portal=""
	use:portal
	inert={!isPresent}
	style="left: {place.left}px; top: {place.top}px; opacity: {opacity}; pointer-events: {isPresent
		? 'auto'
		: 'none'}; visibility: {layout ? 'visible' : 'hidden'};"
	class={cn('fixed z-[9999]', shadow && '[filter:drop-shadow(0_10px_18px_rgba(0,0,0,0.14))]')}
>
	<div
		bind:this={contentEl}
		id={ctx.contentId}
		role="dialog"
		aria-labelledby={ctx.triggerId}
		tabindex={-1}
		style="clip-path: {clipPath}; border-radius: {radius}px; max-height: {layout
			? `${place.availableHeight}px`
			: 'none'}; overflow-x: hidden; overflow-y: auto;"
		class={cn(
			// The panel holds focus when nothing inside it can. An inset ring
			// stays inside the clip that would cut off an outline.
			'border border-border bg-background outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
			className
		)}
	>
		{@render children?.()}
	</div>
</div>
