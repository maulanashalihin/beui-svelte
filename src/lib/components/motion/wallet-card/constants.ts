import { SPRING_MORPH } from "../../../ease";

// Trigger box grows into the full-width panel and back, one shared surface.
// React springs this with SPRING_MORPH (duration 0.5s, bounce 0.22). Svelte's
// Spring works in a 0..1 per-frame model, so the pair below is the same physics
// converted: ω = 2π/0.5 per second, ζ ≈ 0.43 for 22% overshoot,
// k = (ω/60)², c = 2ζ(ω/60). SPRING_MORPH is re-exported for parity.
export { SPRING_MORPH };
export const MORPH = { stiffness: 0.044, damping: 0.18 };

// List items stagger in after the surface lands (React's LIST/ITEM variants):
// first item at 120ms, then one every 35ms.
export const LIST_DELAY_MS = 120;
export const ITEM_STAGGER_MS = 35;

// Shared padding for the account trigger + panel header so the avatar/name stay
// put as the box morphs - the panel reads as the trigger itself growing open.
export const HEAD = "flex items-center gap-2 px-2 py-1.5 text-left";
