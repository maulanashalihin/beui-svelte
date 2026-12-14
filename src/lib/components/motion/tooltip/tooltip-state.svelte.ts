export type TooltipSide = 'top' | 'right' | 'bottom' | 'left';
export type TooltipAlign = 'start' | 'center' | 'end';
export type TooltipPoint = {
	/** Horizontal position; for `anchorPoint`, a 0 to 1 fraction of the anchor's width. */
	x: number;
	/** Vertical position; for `anchorPoint`, a 0 to 1 fraction of the anchor's height. */
	y: number;
};
export type TooltipAnchorEl = HTMLElement | SVGElement;

export interface TooltipTiming {
	/** Delay before a hover opens a tooltip (ms). */
	delay: number;
	/** Delay before a tooltip closes once the pointer has left it (ms). */
	closeDelay: number;
	/** After one tooltip closes, others open instantly for this long (ms). */
	skipDelay: number;
}

export const TOOLTIP_TIMING_KEY = 'beui-tooltip-timing';
export const TOOLTIP_KEY = 'beui-tooltip';

export const DEFAULT_TIMING: TooltipTiming = { delay: 120, closeDelay: 0, skipDelay: 300 };

/**
 * Shared warm-toolbar state: moving along a toolbar should feel instant after
 * the first label, and only one label may show at a time — a keyboard-focused
 * control and a hovered one would otherwise both claim the screen.
 */
export const tooltipSingleton: {
	lastClosedAt: number;
	current: { close: () => void } | null;
} = { lastClosedAt: 0, current: null };

export interface TooltipState {
	open: boolean;
	/** Show and hide without animating (keyboard focus, a warm toolbar, a replaced label). */
	instant: boolean;
	contentId: string;
	labelId: string;
	asLabel: boolean;
	empty: boolean;
	disabled: boolean;
	followCursor: boolean;
	triggerEl: TooltipAnchorEl | null;
	floatingEl: HTMLElement | null;
	close: () => void;
	finish: (now: boolean) => void;
	openNow: (now?: boolean) => void;
	requestOpen: () => void;
	requestClose: () => void;
	startGrace: (exit: { x: number; y: number }, from: Element, to: Element | null) => void;
	onContentEnter: () => void;
	onContentLeave: (event: PointerEvent) => void;
}
