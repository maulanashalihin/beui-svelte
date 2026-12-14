// Shared state for the animated sidebar family. Port of beUI React's
// `animated-sidebar/context.ts`: the provider owns desktop/mobile open
// state, the mobile flag and reduced-motion; the sidebar panel owns its
// collapsed/side facts for the parts inside it, and each menu owns the
// shared active-button pill its rows register with.

import { getContext } from 'svelte';

export type SidebarState = 'expanded' | 'collapsed';
export type SidebarSide = 'left' | 'right';
export type SidebarVariant = 'sidebar' | 'floating' | 'inset';
export type SidebarCollapsible = 'offcanvas' | 'icon' | 'none';

/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
export const animatedSidebarMessages = {
	label: 'Sidebar',
	toggle: 'Toggle sidebar',
	close: 'Close sidebar'
};

export type AnimatedSidebarMessages = typeof animatedSidebarMessages;

export interface AnimatedSidebarContextValue {
	/** Whether the viewport is at the mobile breakpoint. */
	isMobile: boolean;
	/** Shared-element id for the active menu pill. */
	layoutId: string;
	/** Whether the desktop sidebar is expanded. */
	open: boolean;
	/** Whether the mobile drawer is open. */
	openMobile: boolean;
	/** Whether the user asked the OS to reduce motion. */
	reduce: boolean;
	/** Expands or collapses the desktop sidebar. */
	setOpen: (open: boolean) => void;
	/** Opens or closes the mobile drawer. */
	setOpenMobile: (open: boolean) => void;
	/** `"expanded"` while open, `"collapsed"` otherwise. */
	sidebarState: SidebarState;
	/** Toggles the sidebar for the current breakpoint. */
	toggleSidebar: () => void;
	/** The trigger button element, for focus return. */
	triggerEl: HTMLButtonElement | null;
	/** Resolves a message key in the provider's locale. */
	t: (key: keyof AnimatedSidebarMessages) => string;
}

export interface AnimatedSidebarPanelContextValue {
	/** Whether the panel is folded to its icon rail. */
	collapsed: boolean;
	/** How the panel collapses. */
	collapsible: SidebarCollapsible;
	/** Which edge of the layout the panel sits on. */
	side: SidebarSide;
}

/** The pill a menu springs between its active buttons. */
export interface AnimatedSidebarMenuContextValue {
	/** The currently active menu button element, if any. */
	activeEl: HTMLElement | null;
	/** Registers (or clears) a menu button as the pill's target. */
	setActiveButton: (el: HTMLElement, active: boolean) => void;
}

export const ANIMATED_SIDEBAR_KEY = 'beui-animated-sidebar';
export const ANIMATED_SIDEBAR_PANEL_KEY = 'beui-animated-sidebar-panel';
export const ANIMATED_SIDEBAR_MENU_KEY = 'beui-animated-sidebar-menu';

/** Shared state for custom children inside an AnimatedSidebarProvider. */
export function useAnimatedSidebar(): AnimatedSidebarContextValue {
	const ctx = getContext<AnimatedSidebarContextValue>(ANIMATED_SIDEBAR_KEY);
	if (!ctx) {
		throw new Error('useAnimatedSidebar must be used inside <AnimatedSidebarProvider>.');
	}
	return ctx;
}

/** Panel facts for parts inside an AnimatedSidebar. */
export function useAnimatedSidebarPanel(): AnimatedSidebarPanelContextValue {
	const ctx = getContext<AnimatedSidebarPanelContextValue>(ANIMATED_SIDEBAR_PANEL_KEY);
	if (!ctx) {
		throw new Error('Animated Sidebar parts must be used inside <AnimatedSidebar>.');
	}
	return ctx;
}
