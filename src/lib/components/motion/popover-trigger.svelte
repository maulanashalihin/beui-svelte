<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface PopoverTriggerProps extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Use the rendered child element as the trigger instead of rendering a
		 * button. Listeners and aria wiring land on that element (found inside a
		 * box-less wrapper; React clones the child directly).
		 */
		asChild?: boolean;
		/** Classes merged onto the rendered button (or the child, with `asChild`). */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { createTapGesture } from '../../hooks/use-tap-gesture';
	import { cn } from '../../utils';
	import { POPOVER_KEY, type PopoverContextValue } from './popover.svelte';

	let {
		asChild = false,
		class: className,
		children,
		...rest
	}: PopoverTriggerProps = $props();

	const ctx = getContext<PopoverContextValue>(POPOVER_KEY);
	if (!ctx) throw new Error('PopoverTrigger must be used within <Popover>');

	let wrapEl = $state<HTMLElement | null>(null);
	let buttonEl = $state<HTMLButtonElement | null>(null);
	// What the last gesture on the trigger was, and whether the panel was
	// already open when it started. A click reports neither.
	const tap = createTapGesture<boolean>();

	// Listeners go on the element itself rather than on props, so a component
	// that owns its own handlers keeps them. `compose` steps aside for a child
	// that handled the event itself (`defaultPrevented`); `observe` only
	// records the gesture, so it always runs.
	$effect(() => {
		const anchor = (asChild
			? ((wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl)
			: buttonEl) as HTMLElement | null;
		ctx.triggerEl = anchor;
		if (!anchor) return;

		const onFocus = (event: FocusEvent) => {
			if (event.defaultPrevented) return;
			ctx.openHover();
		};
		const onBlur = (event: FocusEvent) => {
			if (event.defaultPrevented) return;
			// Moving focus between descendants of the trigger is not a blur-out.
			if (event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget)) return;
			ctx.scheduleClose();
		};
		const onPointerDown = (event: PointerEvent) => {
			tap.start(event, ctx.open);
		};
		const onPointerCancel = () => tap.drop();
		const onKeyDown = () => tap.drop();
		const onClick = (event: MouseEvent) => {
			if (event.defaultPrevented) return;
			if (ctx.triggerMode === 'hover') {
				// The hover trigger keeps its hover path and *adds* a tap one: a
				// hovering pointer has already opened the panel, and a keyboard
				// press arrives with no pointerdown behind it, so only a tap
				// toggles. The gesture's start state says which way.
				const gesture = tap.take();
				if (!gesture || gesture.pointerType === 'mouse') return;
				ctx.setOpen(!gesture.state);
			} else {
				ctx.toggle();
			}
		};

		if (ctx.triggerMode === 'hover') {
			anchor.addEventListener('focusin', onFocus);
			anchor.addEventListener('focusout', onBlur);
			anchor.addEventListener('pointerdown', onPointerDown);
			anchor.addEventListener('pointercancel', onPointerCancel);
			anchor.addEventListener('keydown', onKeyDown);
		}
		anchor.addEventListener('click', onClick);
		return () => {
			if (ctx.triggerEl === anchor) ctx.triggerEl = null;
			anchor.removeEventListener('focusin', onFocus);
			anchor.removeEventListener('focusout', onBlur);
			anchor.removeEventListener('pointerdown', onPointerDown);
			anchor.removeEventListener('pointercancel', onPointerCancel);
			anchor.removeEventListener('keydown', onKeyDown);
			anchor.removeEventListener('click', onClick);
		};
	});

	// Aria wiring and the above-the-goo positioning classes land on the
	// consumer's own element with `asChild` (React clones them onto the child).
	$effect(() => {
		if (!asChild) return;
		const anchor = (wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl;
		if (!anchor) return;
		const applied: string[] = [];
		const previous = {
			haspopup: anchor.getAttribute('aria-haspopup'),
			expand: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls'),
			state: anchor.getAttribute('data-state')
		};
		anchor.setAttribute('aria-haspopup', 'dialog');
		anchor.setAttribute('aria-expanded', ctx.open ? 'true' : 'false');
		if (ctx.open) anchor.setAttribute('aria-controls', ctx.contentId);
		else anchor.removeAttribute('aria-controls');
		anchor.setAttribute('data-state', ctx.open ? 'open' : 'closed');
		for (const token of ['relative', 'z-0', ...(className ?? '').split(/\s+/).filter(Boolean)]) {
			if (!anchor.classList.contains(token)) applied.push(token);
			anchor.classList.add(token);
		}
		return () => {
			for (const token of applied) anchor.classList.remove(token);
			for (const [name, value] of [
				['aria-haspopup', previous.haspopup],
				['aria-expanded', previous.expand],
				['aria-controls', previous.controls],
				['data-state', previous.state]
			] as const) {
				if (value === null) anchor.removeAttribute(name);
				else anchor.setAttribute(name, value);
			}
		};
	});
</script>

{#if asChild}
	<span bind:this={wrapEl} class="contents">
		{@render children?.()}
	</span>
{:else}
	<button
		bind:this={buttonEl}
		type="button"
		aria-haspopup="dialog"
		aria-expanded={ctx.open}
		aria-controls={ctx.open ? ctx.contentId : undefined}
		data-state={ctx.open ? 'open' : 'closed'}
		{...rest}
		class={cn('relative z-0', className)}
	>
		{@render children?.()}
	</button>
{/if}
