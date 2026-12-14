<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { SidebarSide } from './context.svelte';

	export interface MobileSidebarProps {
		/** Accessible name for the mobile dialog. */
		ariaLabel: string;
		/** Which edge of the viewport the sheet slides in from. */
		side: SidebarSide;
		/** Classes merged onto the mobile panel. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { useFocusTrap } from '../../../hooks/use-focus-trap.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useScrollLock } from '../../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';
	import {
		ANIMATED_SIDEBAR_PANEL_KEY,
		useAnimatedSidebar,
		type AnimatedSidebarPanelContextValue
	} from './context.svelte';
	import { PANEL_MS, REDUCED_MS, panelEase } from './motion';

	let {
		ariaLabel,
		side,
		class: className,
		children
	}: MobileSidebarProps = $props();

	const ctx = useAnimatedSidebar();

	const panelCtx = $state<AnimatedSidebarPanelContextValue>(
		untrack(() => ({ collapsed: false, collapsible: 'none' as const, side }))
	);
	$effect(() => {
		panelCtx.side = side;
	});
	setContext(ANIMATED_SIDEBAR_PANEL_KEY, panelCtx);

	const presence = usePresence(
		() => ctx.openMobile,
		() => (ctx.reduce ? REDUCED_MS + 20 : PANEL_MS + 20)
	);

	let panelEl = $state<HTMLDivElement | null>(null);

	// A modal sheet: focus moves in, Tab stays inside, Escape closes, and focus
	// returns to the opener. The fixed body lock holds on iOS Safari too.
	useFocusTrap(
		() => ctx.openMobile,
		() => panelEl,
		{ onEscape: () => ctx.setOpenMobile(false) }
	);
	useScrollLock(() => ctx.openMobile, { fixed: true });

	// A drawer that mounts already open (controlled or resized into) starts
	// at its resting spot instead of sliding in.
	const startsOpen = untrack(() => ctx.openMobile);
	const panelProg = new Tween(startsOpen ? 1 : 0, { duration: PANEL_MS, easing: panelEase });
	const backdropProg = new Tween(startsOpen ? 1 : 0, { duration: PANEL_MS, easing: panelEase });
	$effect(() => {
		const isOpen = ctx.openMobile;
		const reduce = ctx.reduce;
		void panelProg.set(isOpen ? 1 : 0, {
			duration: reduce ? REDUCED_MS : PANEL_MS,
			easing: panelEase
		});
		void backdropProg.set(isOpen ? 1 : 0, {
			duration: reduce ? REDUCED_MS : PANEL_MS,
			easing: panelEase
		});
	});

	const panelTransform = $derived.by(() => {
		if (ctx.reduce) return 'translateX(0%)';
		const offscreen = side === 'left' ? -100 : 100;
		return `translateX(${offscreen * (1 - panelProg.current)}%)`;
	});
	const panelOpacity = $derived(ctx.reduce ? panelProg.current : 1);
</script>

<!-- Two fixed siblings inside a portalled `contents` wrapper, so no
	transformed or clipped ancestor can trap them: the backdrop paints the
	scrim across the viewport, the panel paints its own surface inset off one
	edge. Both hang off the presence gate, so interaction releases in the
	same commit that starts the exit. -->
{#if presence.present}
	<div use:portal class="contents">
		<button
			type="button"
			aria-label={ctx.t('close')}
			tabindex={ctx.openMobile ? 0 : -1}
			inert={!ctx.openMobile}
			style="pointer-events: {ctx.openMobile
				? 'auto'
				: 'none'}; opacity: {backdropProg.current};"
			onclick={() => ctx.setOpenMobile(false)}
			class="fixed inset-0 z-50 h-full w-full cursor-default bg-black/40 md:hidden"
		></button>

		<div
			bind:this={panelEl}
			tabindex={-1}
			role="dialog"
			aria-modal="true"
			aria-label={ariaLabel}
			aria-hidden={!ctx.openMobile || undefined}
			inert={!ctx.openMobile}
			data-mobile="true"
			data-state={ctx.openMobile ? 'expanded' : 'collapsed'}
			data-side={side}
			style="pointer-events: {ctx.openMobile
				? 'auto'
				: 'none'}; transform: {panelTransform}; opacity: {panelOpacity}; width: var(--sidebar-width-mobile, 18rem);"
			class={cn(
				'fixed inset-y-0 z-50 flex h-dvh max-w-[88vw] flex-col overflow-hidden will-change-transform md:hidden',
				'border-border bg-background shadow-2xl',
				side === 'left' ? 'left-0 border-r' : 'right-0 border-l',
				className
			)}
		>
			{@render children?.()}
		</div>
	</div>
{/if}
