<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type MorphSide = 'top' | 'bottom';
	export type MorphAlign = 'start' | 'end';

	export interface MorphPopoverContextValue {
		open: boolean;
		setOpen: (open: boolean) => void;
		toggle: () => void;
		triggerId: string;
		contentId: string;
		/** The element the panel measures against - see `registerTrigger`. */
		triggerEl: HTMLElement | null;
		registerTrigger: (node: HTMLElement | null) => void;
		/** The root wrapper, standing in as anchor until a trigger registers. */
		rootEl: HTMLElement | null;
		contentEl: HTMLElement | null;
		/** Arms or disarms moving focus into the panel as it next appears. */
		armFocusOnOpen: (armed: boolean) => void;
		/** Reads and disarms the flag set by `armFocusOnOpen`. */
		takeFocusOnOpen: () => boolean;
	}

	export const MORPH_POPOVER_KEY = 'beui-morph-popover';

	export interface MorphPopoverProps {
		/** Whether the popover is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the popover starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Classes merged onto the wrapper around the trigger. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { onDestroy, setContext, untrack } from 'svelte';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		class: className,
		children
	}: MorphPopoverProps = $props();

	const baseId = untrack(() => `beui-morph-popover-${Math.random().toString(36).slice(2, 10)}`);
	const triggerId = `${baseId}-trigger`;
	const contentId = `${baseId}-content`;

	let rootEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLElement | null>(null);
	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	function toggle() {
		setOpen(!open);
	}

	// A keyboard open arms focus for the panel to take as it appears. Any later
	// key or pointer press disarms it, so an open the parent declined cannot
	// leave it armed for a later open that nobody asked to focus.
	let focusOnOpen = false;
	let disarm: AbortController | null = null;

	function armFocusOnOpen(armed: boolean) {
		disarm?.abort();
		disarm = null;
		focusOnOpen = armed;
		if (!armed) return;
		const controller = new AbortController();
		const stop = () => {
			focusOnOpen = false;
			controller.abort();
		};
		const options = { capture: true, signal: controller.signal };
		document.addEventListener('keydown', stop, options);
		document.addEventListener('pointerdown', stop, options);
		disarm = controller;
	}

	function takeFocusOnOpen() {
		const armed = focusOnOpen;
		armFocusOnOpen(false);
		return armed;
	}

	onDestroy(() => disarm?.abort());

	function registerTrigger(node: HTMLElement | null) {
		triggerEl = node;
	}

	// The panel is a `role="dialog"` and goes inert the moment it closes, so
	// focus cannot be left sitting inside it: a dismissal hands it back to the
	// trigger, the way the ARIA dialog pattern asks. A pointer dismissal takes
	// the focus onward itself when it lands on something focusable - this only
	// catches the case where it would otherwise be stranded. When no trigger has
	// registered, the root anchor stands in only if it can actually hold focus.
	function close() {
		setOpen(false);
		const focused = document.activeElement;
		const inPanel =
			focused instanceof HTMLElement && Boolean(ctx.contentEl?.contains(focused));
		if (!inPanel) return;
		const restore = triggerEl ?? (rootEl && rootEl.tabIndex >= 0 ? rootEl : null);
		restore?.focus();
	}

	// Inside is the root anchor and the portaled panel. Until the root mounts
	// there is nothing to measure "outside" against, so nothing dismisses.
	useDismiss({
		open: () => open,
		onDismiss: () => close(),
		isInside: (target) =>
			!rootEl || Boolean(rootEl.contains(target)) || Boolean(ctx.contentEl?.contains(target))
	});

	const ctx = $state<MorphPopoverContextValue>(
		untrack(() => ({
			open,
			setOpen,
			toggle,
			triggerId,
			contentId,
			triggerEl: null,
			registerTrigger,
			rootEl: null,
			contentEl: null,
			armFocusOnOpen,
			takeFocusOnOpen
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.triggerEl = triggerEl;
		ctx.rootEl = rootEl;
	});

	setContext(MORPH_POPOVER_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('relative inline-flex', className)}>
	{@render children?.()}
</div>
