<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface CopyTriggerProps {
		/** Accessible name for the button (its tooltip carries the short label). */
		label: string;
		/** Tooltip text shown on hover and focus. */
		tooltip: Snippet;
		/** Icon content (copy glyph, or check while copied). */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { MORPH_POPOVER_KEY, type MorphPopoverContextValue } from '../popover-morph.svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import IconButton from './icon-button.svelte';

	let { label, tooltip, children }: CopyTriggerProps = $props();

	const morphCtx = getContext<MorphPopoverContextValue>(MORPH_POPOVER_KEY);
	if (!morphCtx) throw new Error('CopyTrigger must be used within <MorphPopover>');

	let triggerWrapEl = $state<HTMLSpanElement | null>(null);

	// Register the icon button as the morph popover's trigger by hand: the
	// Tooltip wrapper and the trigger both want the button itself (Svelte
	// cannot clone snippets, and nested box-less wrappers have no geometry),
	// so the wiring a trigger component would do lands here directly.
	$effect(() => {
		const anchor = triggerWrapEl?.querySelector<HTMLElement>(':scope button') ?? null;
		morphCtx.registerTrigger(anchor);
		if (!anchor) return;

		const previous = {
			id: anchor.getAttribute('id'),
			haspopup: anchor.getAttribute('aria-haspopup'),
			expand: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls')
		};
		if (!anchor.id) anchor.id = morphCtx.triggerId;
		anchor.setAttribute('aria-haspopup', 'dialog');
		anchor.setAttribute('aria-expanded', morphCtx.open ? 'true' : 'false');
		if (morphCtx.open) anchor.setAttribute('aria-controls', morphCtx.contentId);
		else anchor.removeAttribute('aria-controls');

		let keyboard = false;
		const onKeyDown = (event: KeyboardEvent) => {
			keyboard = event.key === 'Enter' || event.key === ' ';
		};
		const onPointerDown = () => {
			keyboard = false;
		};
		const onClick = (event: MouseEvent) => {
			if (event.defaultPrevented) return;
			// Enter and Space reach here as a click with `detail` 0 after their
			// keydown on this element. Only a keyboard open moves focus in.
			const fromKeyboard = keyboard && event.detail === 0;
			keyboard = false;
			morphCtx.armFocusOnOpen(!morphCtx.open && fromKeyboard);
			morphCtx.toggle();
		};
		anchor.addEventListener('keydown', onKeyDown);
		anchor.addEventListener('pointerdown', onPointerDown);
		anchor.addEventListener('click', onClick);
		return () => {
			morphCtx.registerTrigger(null);
			anchor.removeEventListener('keydown', onKeyDown);
			anchor.removeEventListener('pointerdown', onPointerDown);
			anchor.removeEventListener('click', onClick);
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

<span bind:this={triggerWrapEl} class="contents">
	<Tooltip content={tooltip}>
		<IconButton {label} expanded={morphCtx.open} onClick={() => {}}>
			{@render children?.()}
		</IconButton>
	</Tooltip>
</span>
