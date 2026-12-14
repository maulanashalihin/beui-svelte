<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ColorPickerContentProps {
		/** Edge of the trigger the panel lines up with. Default "start". */
		align?: 'start' | 'end';
		/** Classes merged onto the panel. */
		class?: string;
		/** Accessible name for the panel. Default: "Color picker" */
		'aria-label'?: string;
		children?: Snippet;
	}

	/** Minimum gap between the panel and the viewport edge, in px. */
	const VIEWPORT_GUTTER = 8;
</script>

<script lang="ts">
	import { setContext, tick, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { COLOR_PICKER_MORPH_KEY, useColorPickerContext } from './root.svelte';

	let {
		align = 'start',
		class: className,
		'aria-label': ariaLabel,
		children
	}: ColorPickerContentProps = $props();

	const ctx = useColorPickerContext('ColorPickerContent');
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);

	// Keep the surface mounted through its exit (AnimatePresence in React).
	const presence = usePresence(
		() => ctx.open,
		() => (reduceHook.current ? 120 : 160)
	);

	let panelEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.registerPanel(panelEl);
		return () => ctx.registerPanel(null);
	});

	// Keep the panel on screen horizontally. Written before paint, and before
	// the area measures, so it lands where the panel really is.
	$effect(() => {
		const panel = panelEl;
		if (!ctx.open || !panel) return;
		panel.style.marginLeft = '0px';
		const rect = panel.getBoundingClientRect();
		const max = document.documentElement.clientWidth - VIEWPORT_GUTTER;
		let shift = 0;
		if (rect.right > max) shift = max - rect.right;
		if (rect.left + shift < VIEWPORT_GUTTER) shift = VIEWPORT_GUTTER - rect.left;
		panel.style.marginLeft = `${shift}px`;
	});

	useDismiss({
		open: () => ctx.open,
		onDismiss: () => ctx.setOpen(false),
		isInside: (target) =>
			Boolean(ctx.rootEl?.contains(target)) || Boolean(panelEl?.contains(target)),
		layerEl: () => panelEl ?? ctx.rootEl
	});

	// Hand focus in on open, and back to the trigger when it closes from inside.
	// Skipped on mount, so a picker that starts open does not steal page focus.
	let wasOpen = untrack(() => ctx.open);
	$effect(() => {
		if (wasOpen === ctx.open) return;
		wasOpen = ctx.open;
		if (ctx.open) {
			void tick().then(() => {
				panelEl
					?.querySelector<HTMLElement>(
						'[role="slider"]:not([aria-disabled]), input:not(:disabled), button:not(:disabled)'
					)
					?.focus({ preventScroll: true });
			});
			return;
		}
		const active = document.activeElement;
		if (!active || active === document.body || panelEl?.contains(active)) {
			ctx.triggerEl?.focus({ preventScroll: true });
		}
	});

	// Entrance: the surface fades on its own layer (so the morphing area is
	// never faded with it); the rows follow a beat later. React staggers each
	// child row - a Svelte snippet cannot be split per child, so the rows
	// travel as one group here.
	const surfaceFade = new Tween(0, { duration: 160, easing: easeOut, delay: 100 });
	const rowsIn = new Tween(0, { duration: 200, easing: easeOut, delay: 100 });
	$effect(() => {
		if (ctx.open) {
			surfaceFade.set(1, { duration: 160, easing: easeOut, delay: 100 });
			rowsIn.set(1, { duration: 200, easing: easeOut, delay: 100 });
		} else {
			surfaceFade.set(0, { duration: 100, easing: easeOut });
			rowsIn.set(0, { duration: 100, easing: easeOut });
		}
	});

	setContext(COLOR_PICKER_MORPH_KEY, true);
</script>

{#if presence.present}
	<div
		bind:this={panelEl}
		id={`${ctx.id}-content`}
		role="dialog"
		aria-label={ariaLabel ?? ctx.t('dialog')}
		style="pointer-events: {ctx.open ? 'auto' : 'none'};"
		class={cn(
			'absolute top-full z-50 mt-2 flex w-72 flex-col gap-3 p-3',
			align === 'end' ? 'right-0' : 'left-0',
			className
		)}
	>
		<!-- The surface fades on its own layer so the morphing area is never faded with it. -->
		<div
			aria-hidden="true"
			class="absolute inset-0 -z-10 rounded-2xl border border-border bg-background shadow-[0_12px_32px_-8px_rgb(0_0_0/0.25)]"
			style="opacity: {surfaceFade.current};"
		></div>
		<div
			class="flex flex-col gap-3"
			style="opacity: {rowsIn.current}; transform: translateY({reduce
				? 0
				: (1 - rowsIn.current) * -6}px); filter: blur({reduce ? 0 : (1 - rowsIn.current) * 4}px);"
		>
			{@render children?.()}
		</div>
	</div>
{/if}
