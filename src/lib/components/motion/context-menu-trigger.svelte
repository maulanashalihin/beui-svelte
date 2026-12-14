<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { MenuPoint } from './context-menu.svelte';

	export interface ContextMenuTriggerProps
		extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Use the rendered child element as the trigger instead of rendering a
		 * button. Listeners and aria wiring are attached to that element.
		 * Svelte cannot clone snippets, so the child is found inside a
		 * box-less wrapper (React clones the child directly).
		 */
		asChild?: boolean;
		/** Stops right-click, long press and the keyboard from opening the menu. Default: false */
		disabled?: boolean;
		/** Classes merged onto the trigger element. */
		class?: string;
		children?: Snippet;
	}

	const LONG_PRESS_DELAY = 520;
	const LONG_PRESS_TOLERANCE = 10;
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { TOUCH_GESTURE_CONTENT_CLASS, holdSelection } from '../../touch';
	import { cn } from '../../utils';
	import { CONTEXT_MENU_KEY, type ContextMenuContextValue } from './context-menu.svelte';

	let {
		asChild = false,
		disabled = false,
		class: className,
		children,
		...rest
	}: ContextMenuTriggerProps = $props();

	const ctx = getContext<ContextMenuContextValue>(CONTEXT_MENU_KEY);
	if (!ctx) throw new Error('ContextMenuTrigger must be used within <ContextMenu>');

	let el = $state<HTMLElement | null>(null);
	let buttonEl = $state<HTMLButtonElement | null>(null);

	let longPressTimer: ReturnType<typeof setTimeout> | null = null;
	let touchOrigin: MenuPoint | null = null;
	let releaseSelection: (() => void) | null = null;

	function cancelLongPress() {
		if (longPressTimer) {
			clearTimeout(longPressTimer);
			longPressTimer = null;
		}
		touchOrigin = null;
	}

	// Held for the whole press, not just the timer: a gesture that turned into a
	// drag must not paint a selection under the finger either.
	function endPress() {
		cancelLongPress();
		releaseSelection?.();
		releaseSelection = null;
	}

	// Listeners go on the element itself when mounted, so a consumer's own
	// handlers (registered by the template first) run before ours and can
	// `preventDefault` to keep the menu closed.
	$effect(() => {
		const anchor = (asChild
			? ((el?.querySelector(':scope > *') as HTMLElement | null) ?? el)
			: buttonEl) as HTMLElement | null;
		ctx.triggerEl = anchor;
		if (!anchor) return;

		const onPointerDown = (event: PointerEvent) => {
			// A pen presses the same way a finger does and gets no `contextmenu`
			// out of the platform for it, so it holds to open too. A mouse has
			// the right button and is left to `onContextMenu`.
			const pressToOpen = event.pointerType === 'touch' || event.pointerType === 'pen';
			if (event.defaultPrevented || disabled || !pressToOpen) return;

			releaseSelection?.();
			releaseSelection = holdSelection(anchor);

			const origin = { x: event.clientX, y: event.clientY };
			touchOrigin = origin;
			longPressTimer = setTimeout(() => {
				ctx.openAt(origin, 'touch');
				longPressTimer = null;
				touchOrigin = null;
			}, LONG_PRESS_DELAY);
		};

		const onPointerMove = (event: PointerEvent) => {
			const origin = touchOrigin;
			if (
				origin &&
				Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >
					LONG_PRESS_TOLERANCE
			) {
				cancelLongPress();
			}
		};

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || disabled) return;
			if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;

			event.preventDefault();
			const rect = anchor.getBoundingClientRect();
			ctx.openAt(
				{ x: rect.left + Math.min(24, rect.width / 2), y: rect.top + rect.height / 2 },
				'keyboard'
			);
		};

		const onContextMenu = (event: MouseEvent) => {
			if (event.defaultPrevented || disabled) return;
			event.preventDefault();
			endPress();
			ctx.openAt({ x: event.clientX, y: event.clientY }, 'pointer');
		};

		const onPointerUp = () => endPress();
		const onPointerCancel = () => endPress();

		anchor.addEventListener('pointerdown', onPointerDown);
		anchor.addEventListener('pointermove', onPointerMove);
		anchor.addEventListener('contextmenu', onContextMenu);
		anchor.addEventListener('keydown', onKeyDown);
		anchor.addEventListener('pointerup', onPointerUp);
		anchor.addEventListener('pointercancel', onPointerCancel);
		return () => {
			endPress();
			if (ctx.triggerEl === anchor) ctx.triggerEl = null;
			anchor.removeEventListener('pointerdown', onPointerDown);
			anchor.removeEventListener('pointermove', onPointerMove);
			anchor.removeEventListener('contextmenu', onContextMenu);
			anchor.removeEventListener('keydown', onKeyDown);
			anchor.removeEventListener('pointerup', onPointerUp);
			anchor.removeEventListener('pointercancel', onPointerCancel);
		};
	});

	// Aria wiring and the touch-callout classes land on the trigger element
	// itself when it is the consumer's own (React clones them onto the child).
	$effect(() => {
		if (!asChild) return;
		const anchor = (el?.querySelector(':scope > *') as HTMLElement | null) ?? el;
		if (!anchor) return;
		const applied: string[] = [];
		const previous = {
			haspopup: anchor.getAttribute('aria-haspopup'),
			expanded: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls')
		};
		anchor.setAttribute('aria-haspopup', 'menu');
		anchor.setAttribute('aria-expanded', ctx.open ? 'true' : 'false');
		if (ctx.open) anchor.setAttribute('aria-controls', ctx.menuId);
		else anchor.removeAttribute('aria-controls');
		for (const token of [...TOUCH_GESTURE_CONTENT_CLASS.split(/\s+/), ...(className ?? '').split(/\s+/)]) {
			if (!token) continue;
			if (!anchor.classList.contains(token)) applied.push(token);
			anchor.classList.add(token);
		}
		return () => {
			for (const token of applied) anchor.classList.remove(token);
			for (const [name, value] of [
				['aria-haspopup', previous.haspopup],
				['aria-expanded', previous.expanded],
				['aria-controls', previous.controls]
			] as const) {
				if (value === null) anchor.removeAttribute(name);
				else anchor.setAttribute(name, value);
			}
		};
	});
</script>

{#if asChild}
	<span bind:this={el} class="contents">
		{@render children?.()}
	</span>
{:else}
	<button
		bind:this={buttonEl}
		type="button"
		aria-haspopup="menu"
		aria-expanded={ctx.open}
		aria-controls={ctx.open ? ctx.menuId : undefined}
		{...rest}
		{disabled}
		class={cn(TOUCH_GESTURE_CONTENT_CLASS, className)}
	>
		{@render children?.()}
	</button>
{/if}
