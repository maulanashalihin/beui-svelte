import { getContext } from 'svelte';
import { retainAudioContext } from '../audio-context';
import type { PlayOptions, Sound } from '../sounds/engine';
import { SOUND_KEY, type SoundContextValue, type SoundSettings } from '../sound-provider.svelte';

/** App-wide sound settings, as set by the nearest `SoundProvider`. */
export function useSoundSettings(): SoundSettings {
	const ctx = getContext<SoundContextValue>(SOUND_KEY);
	return {
		get enabled() {
			return ctx?.enabled ?? true;
		},
		get volume() {
			return ctx?.volume ?? 1;
		}
	};
}

export interface UseSoundOptions {
	/** Getter for the component's `sound` prop; false makes `play` do nothing. */
	enabled?: () => boolean;
	/** 0 to 1 for this sound, on top of the provider volume. */
	volume?: number;
}

/**
 * A stable `play()` for one sound. Port of beUI React's `useSound()`.
 * Does nothing while disabled or muted, and keeps the shared audio context
 * warm only while it can play.
 */
export function useSound(
	sound: Sound,
	{ enabled, volume = 1 }: UseSoundOptions = {}
): (options?: PlayOptions) => void {
	const settings = useSoundSettings();
	const isOn = () =>
		(enabled?.() ?? true) && settings.enabled && settings.volume > 0 && volume > 0;

	$effect(() => {
		if (!isOn()) return;
		return retainAudioContext();
	});

	return (options?: PlayOptions) => {
		if (!isOn()) return;
		sound.play({ ...options, volume: (options?.volume ?? 1) * volume });
	};
}
