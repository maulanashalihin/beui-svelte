<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { MorphAlign, MorphSide } from './popover-morph.svelte';

	export interface MorphPopoverContentProps {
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
		 * Ignored with `onOpenAutoFocus`. (React takes a ref object here.)
		 */
		initialFocus?: () => HTMLElement | null | undefined;
		/** Classes merged onto the panel surface. */
		class?: string;
	}
</script>

<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { MORPH_POPOVER_KEY, type MorphPopoverContextValue } from './popover-morph.svelte';
	import MorphPopoverSurface from './popover-morph-surface.svelte';

	let {
		children,
		side = 'bottom',
		align = 'end',
		sideOffset = 8,
		radius = 16,
		shadow = true,
		onOpenAutoFocus,
		initialFocus,
		class: className
	}: MorphPopoverContentProps = $props();

	const ctx = getContext<MorphPopoverContextValue>(MORPH_POPOVER_KEY);
	if (!ctx) throw new Error('MorphPopoverContent must be used within <MorphPopover>');

	const reduceHook = useReducedMotion();

	// Keep the surface mounted through its exit (AnimatePresence in React):
	// the 0.2s retrace, or the 0.12s reduced-motion fade.
	const presence = usePresence(
		() => ctx.open,
		() => (reduceHook.current ? 120 : 200)
	);

	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});
</script>

{#if clientReady && presence.present}
	<MorphPopoverSurface
		isPresent={presence.isPresent}
		{side}
		{align}
		{sideOffset}
		{radius}
		{shadow}
		{onOpenAutoFocus}
		{initialFocus}
		class={className}
	>
		{@render children?.()}
	</MorphPopoverSurface>
{/if}
