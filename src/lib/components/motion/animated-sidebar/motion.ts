/**
 * Motion tokens for the animated sidebar. Port of beUI React's
 * `animated-sidebar/motion.ts`, reshaped for Svelte's `Spring`/`Tween`
 * (millisecond durations and ready easing functions; the sidebar morph
 * spring has its mass folded in, per `lib/ease.ts` conventions).
 */
import { cubicBezier, easeOut } from '../../../easing';

export { easeOut };

/** The drawer curve: one clean deceleration for panels and sheets. */
export const panelEase = cubicBezier(0.32, 0.72, 0, 1);

/** Panel slide duration in milliseconds. */
export const PANEL_MS = 360;

/** Reduced-motion panel fade duration in milliseconds. */
export const REDUCED_MS = 160;

// The desktop rail settles at a hard zero-width boundary. Keep the spring
// critically damped so it cannot overshoot, pause against that boundary, and
// then snap back during the final frame. React: stiffness 380, damping 35,
// mass 0.75 — folded for Svelte's mass-less Spring.
export const SIDEBAR_MORPH_SPRING = {
	stiffness: 380 / 0.75,
	damping: 35 / 0.75
};

/** Label entrance when the sidebar unfolds: 200ms after an 80ms delay. */
export const LABEL_ENTER_MS = 200;
export const LABEL_ENTER_DELAY_MS = 80;
/** Label exit when the sidebar folds: a quicker 120ms. */
export const LABEL_EXIT_MS = 120;

/** Submenu container open duration. */
export const SUBMENU_OPEN_MS = 200;
/** Submenu container close duration. */
export const SUBMENU_CLOSE_MS = 140;
/** Submenu item duration, both ways. */
export const SUBMENU_ITEM_MS = 180;
/** Delay before the first submenu item starts opening. */
export const SUBMENU_OPEN_DELAY_MS = 35;
/** Stagger between opening submenu items. */
export const SUBMENU_STAGGER_OPEN_MS = 45;
/** Stagger between closing submenu items (last item leaves first). */
export const SUBMENU_STAGGER_CLOSE_MS = 25;
