<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TooltipAlign, TooltipPoint, TooltipSide } from './tooltip-state.svelte';

	export type { TooltipAlign, TooltipPoint, TooltipSide };

	export interface TooltipRootProps {
		/** Whether to show the tooltip in controlled use. An inert anchor keeps it hidden. */
		open?: boolean;
		/** Whether the tooltip starts shown when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called when the tooltip requests to show or hide, including when its anchor becomes inert. */
		onOpenChange?: (open: boolean) => void;
		/** Delay before showing on hover (ms). Keyboard focus shows immediately. */
		delay?: number;
		/** Delay before hiding once the pointer has left (ms). */
		closeDelay?: number;
		/** Never show, e.g. while the label it carries is already visible. */
		disabled?: boolean;
		/**
		 * Use the tooltip as the trigger's accessible name rather than its
		 * description. For icon-only controls whose only label is the tooltip.
		 */
		asLabel?: boolean;
		/** Follow real pointer coordinates; keyboard focus still uses the anchor. */
		followCursor?: boolean;
		/** Id of the tooltip surface. */
		id?: string;
	}

	export interface TooltipProps extends TooltipRootProps {
		/**
		 * Shorthand: the tooltip's content. With it, `children` is the trigger;
		 * without it, compose TooltipTrigger and TooltipContent.
		 */
		content?: Snippet;
		/** Shorthand only: preferred side of the anchor. Flips when there is no room. Default: "top" */
		side?: TooltipSide;
		/** Shorthand only: alignment along the chosen side. Default: "center" */
		align?: TooltipAlign;
		/** Shorthand only: gap between anchor and tooltip (px). */
		sideOffset?: number;
		/** Shorthand only: draw an arrow pointing at the anchor. */
		arrow?: boolean;
		/** Shorthand only: point within the anchor, as fractions of its width and height. */
		anchorPoint?: TooltipPoint;
		/** Shorthand only: classes for the tooltip surface. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, onDestroy, setContext, untrack } from 'svelte';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import TooltipContent from './tooltip-content.svelte';
	import TooltipTrigger from './tooltip-trigger.svelte';
	import { graceArea, inBox, inPolygon, type Point as GracePoint } from './grace';
	import {
		DEFAULT_TIMING,
		TOOLTIP_KEY,
		TOOLTIP_TIMING_KEY,
		tooltipSingleton,
		type TooltipAnchorEl,
		type TooltipTiming
	} from './tooltip-state.svelte';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		delay: delayProp,
		closeDelay: closeDelayProp,
		disabled = false,
		asLabel = false,
		followCursor = false,
		id: idProp,
		content,
		side = 'top',
		align = 'center',
		sideOffset,
		arrow = false,
		anchorPoint,
		class: className,
		children
	}: TooltipProps = $props();

	const timing = getContext<TooltipTiming>(TOOLTIP_TIMING_KEY) ?? DEFAULT_TIMING;
	const delay = $derived(delayProp ?? timing.delay);
	const closeDelay = $derived(closeDelayProp ?? timing.closeDelay);

	let internalOpen = $state(untrack(() => defaultOpen));
	const requestedOpen = $derived(openProp ?? internalOpen);
	let anchorInert = $state(false);
	let instant = $state(false);

	const uid = Math.random().toString(36).slice(2, 10);
	const contentId = untrack(() => idProp) ?? `beui-tooltip-${uid}-content`;
	const labelId = `beui-tooltip-${uid}-label`;

	const isOpen = $derived(requestedOpen && !anchorInert);

	$effect(() => {
		ctx.disabled = disabled;
		ctx.instant = instant;
		ctx.open = isOpen;
	});

	let openTimer: ReturnType<typeof setTimeout> | null = null;
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	let graceCleanup: (() => void) | null = null;

	const self = { close: () => finish(true) };

	function clearTimers() {
		if (openTimer) clearTimeout(openTimer);
		if (closeTimer) clearTimeout(closeTimer);
		openTimer = null;
		closeTimer = null;
	}

	function stopGrace() {
		graceCleanup?.();
		graceCleanup = null;
	}

	// Only a real change reaches the consumer: a pointer leaving a closed
	// tooltip is not news.
	function commit(next: boolean) {
		if (requestedOpen === next) return;
		if (openProp === undefined) internalOpen = next;
		onOpenChange?.(next);
	}

	function openNow(now = false) {
		clearTimers();
		stopGrace();
		if (disabled || ctx.empty || ctx.triggerEl?.closest('[inert]')) return;
		// The label being replaced leaves at once, so two never show together.
		if (tooltipSingleton.current && tooltipSingleton.current !== self) tooltipSingleton.current.close();
		tooltipSingleton.current = self;
		instant = now;
		commit(true);
	}

	function finish(now: boolean) {
		clearTimers();
		stopGrace();
		if (requestedOpen) tooltipSingleton.lastClosedAt = Date.now();
		if (tooltipSingleton.current === self) tooltipSingleton.current = null;
		if (requestedOpen) instant = now;
		commit(false);
	}

	const close = () => finish(false);

	function requestOpen() {
		clearTimers();
		if (requestedOpen || disabled || ctx.empty || ctx.triggerEl?.closest('[inert]')) return;
		// Warm: another label is still showing (the pointer is crossing to this
		// one), or one closed a moment ago. Either way, skip the delay and the fade.
		const warm =
			(tooltipSingleton.current !== null && tooltipSingleton.current !== self) ||
			Date.now() - tooltipSingleton.lastClosedAt < timing.skipDelay;
		if (warm) openNow(true);
		else if (delay <= 0) openNow();
		else openTimer = setTimeout(() => openNow(), delay);
	}

	function requestClose() {
		clearTimers();
		if (closeDelay > 0) {
			closeTimer = setTimeout(close, closeDelay);
		} else close();
	}

	// Hold the label open while the pointer crosses from one box toward the other.
	function startGrace(exit: GracePoint, from: Element, to: Element | null) {
		stopGrace();
		if (!to) return requestClose();
		const target = to.getBoundingClientRect();
		const origin = from.getBoundingClientRect();
		const corridor = graceArea(exit, target);
		const onMove = (event: PointerEvent) => {
			const point = { x: event.clientX, y: event.clientY };
			if (inBox(point, target) || inBox(point, origin)) return;
			if (!inPolygon(point, corridor)) requestClose();
		};
		document.addEventListener('pointermove', onMove);
		graceCleanup = () => document.removeEventListener('pointermove', onMove);
	}

	function onContentEnter() {
		stopGrace();
		clearTimers();
	}

	function onContentLeave(event: PointerEvent) {
		const floating = ctx.floatingEl;
		if (!floating) return;
		startGrace({ x: event.clientX, y: event.clientY }, floating, ctx.triggerEl);
	}

	const ctx = $state(untrack(() => ({
		open: false,
		instant: false,
		contentId,
		labelId,
		asLabel,
		empty: false,
		disabled: false,
		followCursor,
		triggerEl: null as TooltipAnchorEl | null,
		floatingEl: null as HTMLElement | null,
		close,
		finish,
		openNow,
		requestOpen,
		requestClose,
		startGrace,
		onContentEnter,
		onContentLeave
	})));

	setContext(TOOLTIP_KEY, ctx);

	// The inert-anchor observer: an anchor turned inert closes the label even
	// when a grace corridor or close delay would otherwise keep it visible.
	$effect(() => {
		const anchor = ctx.triggerEl;
		if (!requestedOpen || !anchor) {
			anchorInert = false;
			return;
		}
		let wasInert: boolean | undefined;
		const check = () => {
			const isInert = Boolean(anchor.closest('[inert]'));
			if (isInert === wasInert) return;
			wasInert = isInert;
			anchorInert = isInert;
			if (isInert) finish(true);
		};
		const observer = new MutationObserver((records) => {
			if (records.some((record) => record.type === 'childList')) observeAncestors();
			check();
		});
		const observeAncestors = () => {
			observer.disconnect();
			observer.observe(anchor, { attributes: true, attributeFilter: ['inert'] });
			for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
				observer.observe(parent, {
					attributes: true,
					attributeFilter: ['inert'],
					childList: true
				});
			}
			if (!anchor.isConnected) {
				observer.observe(anchor.ownerDocument, { childList: true, subtree: true });
			}
		};
		observeAncestors();
		check();
		return () => observer.disconnect();
	});

	// While open, a trigger that turns disabled loses focus without a blur
	// event, and a window that loses focus never reports the pointer leaving.
	$effect(() => {
		const anchor = ctx.triggerEl;
		if (!isOpen || !anchor) return;
		const observer = new MutationObserver(() => {
			if (anchor.matches(':disabled, [aria-disabled="true"]')) close();
		});
		observer.observe(anchor, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });
		window.addEventListener('blur', close);
		return () => {
			observer.disconnect();
			window.removeEventListener('blur', close);
		};
	});

	// A disabled root, or a trigger-owned label with nothing to say, closes.
	$effect(() => {
		if (disabled || ctx.empty) close();
	});

	onDestroy(() => {
		clearTimers();
		stopGrace();
		if (tooltipSingleton.current === self) tooltipSingleton.current = null;
	});

	// Let other overlays handle presses and Tab on the anchor. Escape is a key
	// press, so the label goes at once; an outside pointer closes animated.
	useDismiss({
		open: () => isOpen,
		onDismiss: (reason) => finish(reason === 'escape'),
		isInside: (target) =>
			Boolean(ctx.triggerEl?.contains(target)) || Boolean(ctx.floatingEl?.contains(target))
	});
</script>

{#if content}
	<TooltipTrigger asChild>
		{@render children?.()}
	</TooltipTrigger>
	<TooltipContent {side} {align} {sideOffset} {arrow} {anchorPoint} class={className}>
		{@render content()}
	</TooltipContent>
{:else}
	{@render children?.()}
{/if}
