import type { Snippet } from 'svelte';

export type ActionSwapItem = {
	/** Unique key, used as the button's value. */
	id: string;
	/** Text shown on the button while this item is active. Hidden when `iconOnly`. */
	label: string | Snippet;
	/** Icon shown before the label while this item is active. */
	icon?: Snippet;
	/** Accessible name while active. Falls back to a string label when `iconOnly`. */
	ariaLabel?: string;
};

export type ActionSwapButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type ActionSwapButtonSize = 'sm' | 'md' | 'lg' | 'icon';
export type ActionSwapAnimation = 'blur' | 'roll' | 'cascade';

/** Animations with a single-element variant set (cascade animates per letter in React). */
export type CoreAnimation = 'blur' | 'roll';
