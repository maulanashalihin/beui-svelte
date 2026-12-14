<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface SoundSettings {
		/** False mutes every beUI sound under the provider. */
		enabled: boolean;
		/** 0 to 1, scales every beUI sound. */
		volume: number;
	}

	export interface SoundContextValue extends SoundSettings {
		/** Nesting depth: the deepest provider decides. */
		depth: number;
	}

	export const SOUND_KEY = 'beui-sound-settings';
</script>

<script lang="ts">
	import { getContext, setContext, untrack } from 'svelte';
	import { registerSoundSettings } from './audio-context';

	let {
		enabled = true,
		volume = 1,
		children
	}: Partial<SoundSettings> & { children?: Snippet } = $props();

	const depth = (getContext<SoundContextValue>(SOUND_KEY)?.depth ?? 0) + 1;
	const value = $state<SoundContextValue>(untrack(() => ({ enabled, volume, depth })));

	// Module-level as well (lib/audio-context.ts), so players outside
	// components and `sound.play()` obey it too.
	const entry = untrack(() => ({ depth, enabled, volume }));
	let registration: ReturnType<typeof registerSoundSettings> | null = null;

	$effect(() => {
		registration = registerSoundSettings(entry);
		return () => {
			registration?.release();
			registration = null;
		};
	});

	$effect(() => {
		value.enabled = enabled;
		value.volume = volume;
		Object.assign(entry, { depth, enabled, volume });
		registration?.update();
	});

	setContext(SOUND_KEY, value);
</script>

{@render children?.()}
