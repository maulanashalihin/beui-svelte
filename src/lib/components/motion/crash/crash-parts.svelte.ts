// Pieces every Crash design shares, so each design only draws its stage.
// The CrashShell component itself lives in crash-shell.svelte beside this module.

/** The width of the viewBox an SVG stage draws in. */
export const STAGE_W = 400;
/**
 * SVG stage labels: 10px on screen however narrow the card. A viewBox scales
 * its text with the stage, so the shell sets --crash-label in viewBox units.
 * The server render has no width to go on and draws them at 10 units.
 */
export const STAGE_LABEL = 'text-[length:var(--crash-label,10px)]';

/** What a design's ticket miniature replays: the round's crash, your cash out and a missed target. */
export interface CrashMiniatureProps {
	/** The crash multiplier the round ended at. */
	crash: number;
	/** Your cash-out multiplier, or null if the round was lost. */
	cashed: number | null;
	/** Seconds into the flight at the cash out, for designs that count steps. */
	cashedT: number | null;
	/** The auto target, only when the round crashed short of it. */
	target: number | null;
	/** Drop the replay animation to its end. */
	reduce: boolean;
}

/** Every miniature is 88 × 48, like Mines' mini map. */
export const MINI = { width: 88, height: 48 } as const;
// The replay starts once the ticket's figures are in, and draws over 0.6s.
export const MINI_REPLAY = { delay: 0.3, duration: 0.6 } as const;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Wraps scenery that streams past into a loop `span` long. */
export const wrap = (value: number, span: number) => ((value % span) + span) % span;

/** A tick step of 1, 2 or 5 times a power of ten, at least `min`. */
export function niceAtLeast(min: number) {
	const power = 10 ** Math.floor(Math.log10(min));
	// toPrecision drops float noise (0.30000000000000004), so steps add up cleanly.
	return Number((([1, 2, 5, 10].find((unit) => unit * power >= min) ?? 10) * power).toPrecision(12));
}
