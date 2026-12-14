<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MorphPopoverTriggerProps extends Omit<HTMLButtonAttributes, 'class'> {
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
	import { MORPH_POPOVER_KEY, type MorphPopoverContextValue } from './popover-morph.svelte';

	let {
		asChild = false,
		class: className,
		children,
		...rest
	}: MorphPopoverTriggerProps = $props();

	const ctx = getContext<MorphPopoverContextValue>(MORPH_POPOVER_KEY);
	if (!ctx) throw new Error('MorphPopoverTrigger must be used within <MorphPopover>');

	let wrapEl = $state<HTMLElement | null>(null);
	let buttonEl = $state<HTMLButtonElement | null>(null);
	// Set by an Enter or Space keydown on the trigger, cleared by a pointer
	// press, read by the click that follows.
	let keyboard = false;

	$effect(() => {
		const anchor = (asChild
			? ((wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl)
			: buttonEl) as HTMLElement | null;
		ctx.registerTrigger(anchor);
		if (!anchor) return;

		const onKeyDown = (event: KeyboardEvent) => {
			keyboard = event.key === 'Enter' || event.key === ' ';
		};
		const onPointerDown = () => {
			keyboard = false;
		};
		const onClick = (event: MouseEvent) => {
			if (event.defaultPrevented) return;
			// Enter and Space reach here as a click with `detail` 0 after their
			// keydown on this element. A pointer click counts at least 1, and a
			// scripted click() has no keydown before it. Only a keyboard open
			// moves focus into the panel.
			const fromKeyboard = keyboard && event.detail === 0;
			keyboard = false;
			ctx.armFocusOnOpen(!ctx.open && fromKeyboard);
			ctx.toggle();
		};

		anchor.addEventListener('keydown', onKeyDown);
		anchor.addEventListener('pointerdown', onPointerDown);
		anchor.addEventListener('click', onClick);
		return () => {
			ctx.registerTrigger(null);
			anchor.removeEventListener('keydown', onKeyDown);
			anchor.removeEventListener('pointerdown', onPointerDown);
			anchor.removeEventListener('click', onClick);
		};
	});

	// Aria wiring lands on the consumer's own element with `asChild` (React
	// clones it onto the child).
	$effect(() => {
		if (!asChild) return;
		const anchor = (wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl;
		if (!anchor) return;
		const previous = {
			id: anchor.getAttribute('id'),
			haspopup: anchor.getAttribute('aria-haspopup'),
			expand: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls')
		};
		if (!anchor.id) anchor.id = ctx.triggerId;
		anchor.setAttribute('aria-haspopup', 'dialog');
		anchor.setAttribute('aria-expanded', ctx.open ? 'true' : 'false');
		if (ctx.open) anchor.setAttribute('aria-controls', ctx.contentId);
		else anchor.removeAttribute('aria-controls');
		return () => {
			for (const [name, value] of [
				['id', previous.id],
				['aria-haspopup', previous.haspopup],
				['aria-expanded', previous.expand],
				['aria-controls', previous.controls]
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
		id={ctx.triggerId}
		aria-haspopup="dialog"
		aria-expanded={ctx.open}
		aria-controls={ctx.open ? ctx.contentId : undefined}
		{...rest}
		class={className}
	>
		{@render children?.()}
	</button>
{/if}
