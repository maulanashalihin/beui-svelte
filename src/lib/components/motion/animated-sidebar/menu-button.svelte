<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuButtonProps {
		/** The row's label content. */
		children?: Snippet;
		/** Icon shown before the label; stays visible in the collapsed rail. */
		icon?: Snippet;
		/** Trailing content such as a count, hidden while collapsed. */
		badge?: Snippet;
		/** Renders a link to this URL instead of a button. */
		href?: string;
		/** Marks the current page and moves the shared highlight here. Default: false */
		isActive?: boolean;
		/** Expanded state of a submenu this button toggles; also shows a chevron. */
		ariaExpanded?: boolean;
		/** Disables the item. Default: false */
		disabled?: boolean;
		/** Close the mobile drawer on select. Defaults to true unless `ariaExpanded` is set. */
		closeOnSelect?: boolean;
		/** Link target, used with `href`. */
		target?: '_blank' | '_self' | '_parent' | '_top';
		/** Link rel, used with `href`. Defaults to "noreferrer noopener" for `_blank`. */
		rel?: string;
		/** Called when the item is clicked. */
		onSelect?: () => void;
		/**
		 * Plain-text label used as the accessible name while collapsed (React
		 * reads it from string children). Omit when the row keeps a visible
		 * name or supplies its own.
		 */
		textLabel?: string;
		/** Classes merged onto the button or link element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ChevronRight } from 'lucide-svelte';
	import { getContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import {
		ANIMATED_SIDEBAR_MENU_KEY,
		useAnimatedSidebar,
		useAnimatedSidebarPanel,
		type AnimatedSidebarMenuContextValue
	} from './context.svelte';
	import { LABEL_ENTER_DELAY_MS, LABEL_ENTER_MS, LABEL_EXIT_MS, REDUCED_MS } from './motion';

	let {
		children,
		icon,
		badge,
		href,
		isActive = false,
		ariaExpanded,
		disabled = false,
		closeOnSelect,
		target,
		rel,
		onSelect,
		textLabel,
		class: className
	}: AnimatedSidebarMenuButtonProps = $props();

	const ctx = useAnimatedSidebar();
	const panel = useAnimatedSidebarPanel();
	const menuCtx = getContext<AnimatedSidebarMenuContextValue>(ANIMATED_SIDEBAR_MENU_KEY);

	let el = $state<HTMLElement | null>(null);

	$effect(() => {
		const node = el;
		if (!menuCtx || !node) return;
		menuCtx.setActiveButton(node, isActive);
		return () => menuCtx.setActiveButton(node, false);
	});

	// The label folds away as the rail collapses and unfolds on the way back.
	const labelProg = new Tween(untrack(() => (panel.collapsed ? 0 : 1)), {
		duration: LABEL_ENTER_MS,
		easing: easeOut
	});
	$effect(() => {
		const isCollapsed = panel.collapsed;
		void labelProg.set(isCollapsed ? 0 : 1, {
			duration: ctx.reduce
				? REDUCED_MS
				: isCollapsed
					? LABEL_EXIT_MS
					: LABEL_ENTER_MS,
			delay: ctx.reduce || isCollapsed ? 0 : LABEL_ENTER_DELAY_MS,
			easing: easeOut
		});
	});

	const chevronRot = new Spring(untrack(() => (ariaExpanded ? 90 : 0)), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		const target = ariaExpanded ? 90 : 0;
		if (ctx.reduce) void chevronRot.set(target, { instant: true });
		else chevronRot.target = target;
	});

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		const target = pressed && !ctx.reduce && !disabled ? 0.98 : 1;
		if (ctx.reduce) void pressScale.set(target, { instant: true });
		else pressScale.target = target;
	});

	function select(event: MouseEvent) {
		if (disabled) {
			event.preventDefault();
			return;
		}
		onSelect?.();
		const shouldCloseOnSelect = closeOnSelect ?? ariaExpanded === undefined;
		if (ctx.isMobile && shouldCloseOnSelect) {
			ctx.setOpenMobile(false);
		}
		// A submenu cannot render in the icon rail, so opening one from there
		// leaves its children unreachable - a pointer can still fall back to the
		// rail or the shortcut, a finger has nothing. Selecting a group unfolds
		// the panel that is about to hold it.
		if (ariaExpanded !== undefined && panel.collapsed && !ctx.isMobile) {
			ctx.setOpen(true);
		}
	}

	const pressHandlers = {
		onpointerdown: () => {
			if (!disabled) pressed = true;
		},
		onpointerup: () => (pressed = false),
		onpointerleave: () => (pressed = false),
		onpointercancel: () => (pressed = false)
	};
</script>

{#snippet content()}
	{#if isActive && !menuCtx}
		<!-- Outside a menu there is no shared pill to travel in; highlight in place. -->
		<span aria-hidden="true" class="absolute inset-0 rounded-full bg-muted"></span>
	{/if}
	{#if icon}
		<span aria-hidden="true" class="relative z-10 grid size-5 shrink-0 place-items-center">
			{@render icon()}
		</span>
	{/if}
	<span
		aria-hidden={panel.collapsed || undefined}
		style="opacity: {labelProg.current}; transform: translateX({-4 *
			(1 - labelProg.current)}px);"
		class={cn(
			'relative z-10 min-w-0 flex-1 truncate',
			panel.collapsed && 'pointer-events-none'
		)}
	>
		{@render children?.()}
	</span>
	{#if badge && !panel.collapsed}
		<span class="relative z-10 shrink-0 text-xs text-muted-foreground">
			{@render badge()}
		</span>
	{/if}
	{#if ariaExpanded !== undefined}
		<span
			aria-hidden="true"
			style="opacity: {labelProg.current}; transform: translateX({4 *
				(1 - labelProg.current)}px) rotate({chevronRot.current}deg);"
			class="relative z-10 grid size-4 shrink-0 place-items-center text-muted-foreground"
		>
			<ChevronRight class="size-3.5" />
		</span>
	{/if}
{/snippet}

{#if href}
	<a
		bind:this={el}
		{href}
		{target}
		rel={rel ?? (target === '_blank' ? 'noreferrer noopener' : undefined)}
		aria-current={isActive ? 'page' : undefined}
		aria-expanded={ariaExpanded}
		aria-disabled={disabled || undefined}
		aria-label={panel.collapsed ? textLabel : undefined}
		title={panel.collapsed ? textLabel : undefined}
		tabindex={disabled ? -1 : undefined}
		data-active={isActive || undefined}
		onclick={select}
		{...pressHandlers}
		style="transform: scale({pressScale.current});"
		class={cn(
			'relative flex min-h-9 w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-full px-3 text-left text-sm font-medium outline-none',
			'text-muted-foreground transition-colors hover:text-foreground',
			'focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring',
			isActive && 'text-foreground',
			disabled && 'cursor-not-allowed opacity-40',
			className
		)}
	>
		{@render content()}
	</a>
{:else}
	<button
		bind:this={el}
		type="button"
		disabled={disabled}
		aria-current={isActive ? 'page' : undefined}
		aria-expanded={ariaExpanded}
		aria-label={panel.collapsed ? textLabel : undefined}
		title={panel.collapsed ? textLabel : undefined}
		data-active={isActive || undefined}
		onclick={select}
		{...pressHandlers}
		style="transform: scale({pressScale.current});"
		class={cn(
			'relative flex min-h-9 w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-full px-3 text-left text-sm font-medium outline-none',
			'text-muted-foreground transition-colors hover:text-foreground',
			'focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring',
			isActive && 'text-foreground',
			disabled && 'cursor-not-allowed opacity-40',
			className
		)}
	>
		{@render content()}
	</button>
{/if}
