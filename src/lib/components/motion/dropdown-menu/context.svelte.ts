// Shared state for the dropdown menu family. Port of beUI React's
// `components/motion/dropdown-menu/context.ts`: the root owns open state,
// sounds and focus policy; each panel (root menu or submenu) owns its rows,
// active highlight, open submenu and diagonal grace corridor.

import { getContext } from 'svelte';
import type { Point } from './placement';

export type FocusTarget = 'first' | 'last' | 'panel' | 'none';

export interface RootContextValue {
	open: boolean;
	/**
	 * `instant` skips the open or close animation: the keyboard asked for it,
	 * and keyboard users open and close menus far too often to wait on motion.
	 */
	setOpen: (open: boolean, focus?: FocusTarget, instant?: boolean) => void;
	focusTarget: FocusTarget;
	/** Whether the latest open or close skips its animation. */
	instant: boolean;
	menuId: string;
	triggerId: string;
	/** The trigger element the root panel anchors to. */
	triggerEl: HTMLElement | null;
	reduce: boolean;
	mounted: boolean;
	/** Plays the select sound when the menu's `sound` prop is on. */
	playSelect: () => void;
}

export const ROOT_KEY = 'beui-dropdown-menu-root';

export function getRoot(component: string): RootContextValue {
	const ctx = getContext<RootContextValue>(ROOT_KEY);
	if (!ctx) throw new Error(`${component} must be used within <DropdownMenu>`);
	return ctx;
}

/** One open panel: the root menu or a submenu. */
export interface LevelContextValue {
	levelId: string;
	present: boolean;
	/** The panel element, so items can return focus to it. */
	panelEl: HTMLElement | null;
	activeId: string | null;
	setActiveId: (id: string | null) => void;
	/** The highlight glides after the pointer, and jumps after a key. */
	glide: boolean;
	openSub: string | null;
	/** `instant` defaults to true when a focus target says the keyboard opened it. */
	setOpenSub: (id: string | null, focus?: FocusTarget, instant?: boolean) => void;
	subFocus: FocusTarget;
	/** Whether the submenu's latest open or close skips its animation. */
	subInstant: boolean;
	/** A pointer on its way from a submenu trigger to the submenu it opened. */
	grace: { current: { polygon: Point[]; until: number } | null };
}

export const LEVEL_KEY = 'beui-dropdown-menu-level';

export function getLevel(component: string): LevelContextValue {
	const ctx = getContext<LevelContextValue>(LEVEL_KEY);
	if (!ctx) {
		throw new Error(`${component} must be used within <DropdownMenuContent>`);
	}
	return ctx;
}
