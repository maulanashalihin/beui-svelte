<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type {
		SidebarCollapsible,
		SidebarSide,
		SidebarVariant
	} from './context.svelte';

	export interface AnimatedSidebarProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Which edge of the layout the sidebar sits on. Default: "left" */
		side?: SidebarSide;
		/** Panel style: bordered edge, floating card, or inset card. Default: "sidebar" */
		variant?: SidebarVariant;
		/** How it collapses: to an icon rail, fully off canvas, or never. Default: "icon" */
		collapsible?: SidebarCollapsible;
		/** Accessible name for the sidebar landmark. Default: "Sidebar" */
		ariaLabel?: string;
		/** Classes merged onto the inner panel that holds the content. */
		panelClass?: string;
		/** Classes merged onto the root aside element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { cn } from '../../../utils';
	import {
		ANIMATED_SIDEBAR_PANEL_KEY,
		useAnimatedSidebar,
		type AnimatedSidebarPanelContextValue
	} from './context.svelte';
	import MobileSidebar from './mobile-sidebar.svelte';
	import { PANEL_MS, REDUCED_MS, SIDEBAR_MORPH_SPRING, panelEase } from './motion';

	let {
		side = 'left',
		variant = 'sidebar',
		collapsible = 'icon',
		ariaLabel: ariaLabelProp,
		panelClass,
		class: className,
		children,
		style,
		...rest
	}: AnimatedSidebarProps = $props();

	const ctx = useAnimatedSidebar();
	const ariaLabel = $derived(ariaLabelProp ?? ctx.t('label'));
	const collapsed = $derived(collapsible !== 'none' && !ctx.open);
	const offcanvas = $derived(collapsed && collapsible === 'offcanvas');

	const panelCtx = $state<AnimatedSidebarPanelContextValue>(
		untrack(() => ({ collapsed, collapsible, side }))
	);
	$effect(() => {
		panelCtx.collapsed = collapsed;
		panelCtx.collapsible = collapsible;
		panelCtx.side = side;
	});
	setContext(ANIMATED_SIDEBAR_PANEL_KEY, panelCtx);

	let asideEl = $state<HTMLElement | null>(null);
	const widthSpring = new Spring(0, SIDEBAR_MORPH_SPRING);
	let widthPlaced = $state(false);

	// The morph targets are CSS variables (`--sidebar-width` and friends), so
	// resolve them to pixels by measuring a hidden probe at that width.
	function peekWidth(varName: string, fallback: number): number {
		const aside = asideEl;
		if (!aside) return fallback;
		const probe = document.createElement('span');
		probe.style.cssText = `position:absolute;visibility:hidden;width:${varName};`;
		aside.appendChild(probe);
		const measured = probe.offsetWidth;
		probe.remove();
		return measured > 0 ? measured : fallback;
	}

	$effect(() => {
		const isCollapsed = collapsed;
		const isOffcanvas = offcanvas;
		const reduce = ctx.reduce;
		if (ctx.isMobile || !asideEl) return;
		const target = isOffcanvas
			? 0
			: isCollapsed
				? peekWidth('var(--sidebar-width-icon)', 68)
				: peekWidth('var(--sidebar-width)', 256);
		if (reduce || !widthPlaced) {
			void widthSpring.set(target, { instant: true });
			widthPlaced = true;
		} else {
			widthSpring.target = target;
		}
	});

	// A provider style change or viewport resize can move the resolved
	// widths; re-aim the spring at the fresh measurement.
	$effect(() => {
		const aside = asideEl;
		if (!aside || ctx.isMobile) return;
		const parent = aside.parentElement;
		if (!parent || typeof ResizeObserver === 'undefined') return;
		const refresh = () => {
			if (!widthPlaced) return;
			const isCollapsed = untrack(() => collapsed);
			const isOffcanvas = untrack(() => offcanvas);
			const target = isOffcanvas
				? 0
				: isCollapsed
					? peekWidth('var(--sidebar-width-icon)', 68)
					: peekWidth('var(--sidebar-width)', 256);
			if (untrack(() => ctx.reduce)) void widthSpring.set(target, { instant: true });
			else widthSpring.target = target;
		};
		const observer = new ResizeObserver(refresh);
		observer.observe(parent);
		return () => observer.disconnect();
	});

	const panelProg = new Tween(1, { duration: PANEL_MS, easing: panelEase });
	$effect(() => {
		void panelProg.set(offcanvas ? 0 : 1, {
			duration: ctx.reduce ? REDUCED_MS : PANEL_MS,
			easing: panelEase
		});
	});
	const panelTransform = $derived.by(() => {
		if (ctx.reduce) return 'translateX(0%)';
		const offscreen = side === 'left' ? -100 : 100;
		return `translateX(${offscreen * (1 - panelProg.current)}%)`;
	});
	const panelOpacity = $derived(offcanvas ? panelProg.current : 1);
</script>

{#if ctx.isMobile}
	<MobileSidebar ariaLabel={ariaLabel} side={side} class={className}>
		{@render children?.()}
	</MobileSidebar>
{:else}
	<aside
		bind:this={asideEl}
		{...rest}
		aria-label={ariaLabel}
		data-slot="sidebar"
		data-state={collapsed ? 'collapsed' : 'expanded'}
		data-collapsible={collapsible}
		data-variant={variant}
		data-side={side}
		style="width: {widthSpring.current}px; {style ?? ''}"
		class={cn(
			'group/sidebar peer relative hidden h-auto shrink-0 will-change-[width] md:block',
			side === 'right' && 'order-last',
			className
		)}
	>
		<div
			style="transform: {panelTransform}; opacity: {panelOpacity};"
			class={cn(
				'sticky top-0 flex h-svh w-full flex-col overflow-hidden bg-background',
				collapsible === 'offcanvas' && 'w-[var(--sidebar-width)]',
				variant === 'sidebar' &&
					(side === 'left' ? 'border-r border-border' : 'border-l border-border'),
				variant === 'floating' &&
					'm-2 h-[calc(100svh-1rem)] rounded-2xl border border-border shadow-sm',
				variant === 'inset' && 'm-2 h-[calc(100svh-1rem)] rounded-2xl',
				panelClass
			)}
		>
			{@render children?.()}
		</div>
	</aside>
{/if}
