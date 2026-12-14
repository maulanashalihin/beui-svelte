// Pieces the casino games share, so each one only draws its own stage: the
// multiplier format and heat colours, and the recent-rounds types. The visual
// shared parts (SoundToggle, GameHistory, GameEyebrow) live in their own
// .svelte files beside this module, mirroring the React game-parts.tsx split.

/** Presses this soon after a round starts or ends are the same press repeated (a double tap, a held key), not the next action (ms). */
export const PRESS_GUARD = 400;

/**
 * Primary for small text: a shade darker on light surfaces and lighter on
 * dark ones, so 10-12px labels keep 4.5:1. Large text and marks use plain
 * primary.
 */
export const PRIMARY_TEXT =
	'text-[color:color-mix(in_oklab,var(--color-primary)_75%,black)] dark:text-[color:color-mix(in_oklab,var(--color-primary)_80%,white)]';

/** How hot a multiplier reads: cool under 2×, warm to 10×, hot beyond. */
export type Heat = 'cool' | 'warm' | 'hot';

/**
 * How hot a multiplier reads: cool under 2×, warm to 10×, hot beyond.
 * Readouts, history and tiles colour by it, so size reads without the digits.
 */
export function heat(multiplier: number): Heat {
	return multiplier >= 10 ? 'hot' : multiplier >= 2 ? 'warm' : 'cool';
}

// Readout and pill colours per heat: neutral, then green, then amber. Primary is
// near-black, too close to neutral to read as a tier.
export const HEAT_TEXT = {
	cool: 'text-foreground',
	warm: 'text-emerald-700 dark:text-emerald-400',
	hot: 'text-amber-700 dark:text-amber-400'
} as const;
export const HEAT_PILL = {
	cool: 'bg-foreground/5 text-muted-foreground',
	warm: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
	hot: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
	// Opt-in through GameHistory's `tier`, for games that mark 100× and up.
	jackpot: 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
} as const;

/** One recent round in the history strip, newest first. */
export interface GameHistoryEntry {
	/** Round number, unique on the page; also the pill's key. */
	id: number;
	/** The round's multiplier. */
	value: number;
}

// Truncated, never rounded up: a 10,960× payout reads 10.9K×, not 11K×.
const COMPACT = new Intl.NumberFormat('en', {
	notation: 'compact',
	maximumFractionDigits: 1,
	roundingMode: 'trunc'
});

/**
 * Large values: compact up to trillions, then scientific (1.4e100), since
 * compact notation stops at T and would print 1e100 as a 100-digit string.
 */
function formatLarge(multiplier: number) {
	if (multiplier < 1e15) return COMPACT.format(multiplier);
	// From toExponential, not log10: 1e100 / 10 ** 100 is 0.999….
	const [mantissa, exponent] = multiplier.toExponential(6).split('e');
	return `${Math.floor(Number(mantissa) * 10) / 10}e${Number(exponent)}`;
}

/** Floors to two decimals, the precision every game settles at. The 1e-9 keeps 2.3 from flooring to 2.29. */
export function floor2(value: number) {
	return Math.floor(value * 100 + 1e-9) / 100;
}

/** A multiplier's number without the sign: 2.50, or shortened when large (12.5K, 1.4e20). */
export function formatOdds(multiplier: number) {
	return multiplier < 10_000 ? multiplier.toFixed(2) : formatLarge(multiplier);
}

/** A multiplier as the games show it: 2.50×, or shortened when large (12.5K×, 1.4e20×). */
export function formatMultiplier(multiplier: number) {
	return `${formatOdds(multiplier)}×`;
}

/** Scale and menu labels: 1.5×, 2×, 1.2K×. */
export function formatShort(multiplier: number) {
	return `${multiplier < 1000 ? +multiplier.toFixed(2) : formatLarge(multiplier)}×`;
}
