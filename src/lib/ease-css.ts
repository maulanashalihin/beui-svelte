import { EASE_DRAWER, EASE_IN, EASE_IN_OUT, EASE_OUT } from './ease';

/** CSS `cubic-bezier(...)` strings for the motion tokens in `ease.ts`. */
export const EASE_OUT_CSS = `cubic-bezier(${EASE_OUT.join(', ')})`;
export const EASE_IN_CSS = `cubic-bezier(${EASE_IN.join(', ')})`;
export const EASE_IN_OUT_CSS = `cubic-bezier(${EASE_IN_OUT.join(', ')})`;
export const EASE_DRAWER_CSS = `cubic-bezier(${EASE_DRAWER.join(', ')})`;
