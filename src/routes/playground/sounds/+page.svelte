<script lang="ts">
	import { Volume2, VolumeX } from 'lucide-svelte';
	import SoundProvider from '$lib/sound-provider.svelte';
	import { useSound } from '$lib/hooks/use-sound.svelte';
	import * as Sounds from '$lib/sounds/index';
	import type { Sound } from '$lib/sounds/engine';

	let enabled = $state(true);
	let volume = $state(0.8);

	const soundEntries = Object.entries(Sounds).filter(
		([name, value]) =>
			name.endsWith('Sound') &&
			typeof value === 'object' &&
			value !== null &&
			'play' in (value as Sound)
	) as Array<[string, Sound]>;

	// One stable player per row via a tiny component-like factory: useSound
	// must run during init, so bind each row through a snippet component below.
</script>

{#snippet soundRow(name: string, sound: Sound)}
	{@const play = useSound(sound)}
	<button
		type="button"
		onclick={() => play()}
		class="flex items-center gap-2 rounded-full border border-neutral-300 px-3 py-1.5 text-sm transition-colors hover:bg-neutral-100"
	>
		<Volume2 class="size-3.5" />
		{name.replace(/Sound$/, '')}
	</button>
{/snippet}

<svelte:head><title>Sounds — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Sounds</h1>
<p class="mt-2 text-sm text-neutral-500">
	All {soundEntries.length} synthesized sounds. Click to play each one.
</p>

<SoundProvider {enabled} {volume}>
	<div class="mt-6 flex flex-col gap-4">
		<div class="flex items-center gap-4">
			<button
				type="button"
				onclick={() => (enabled = !enabled)}
				class="flex items-center gap-2 rounded-full border border-neutral-300 px-3 py-1.5 text-sm"
				aria-pressed={enabled}
			>
				{#if enabled}<Volume2 class="size-4" />{:else}<VolumeX class="size-4" />{/if}
				{enabled ? 'Sound on' : 'Muted'}
			</button>
			<label class="flex items-center gap-2 text-sm">
				Volume {Math.round(volume * 100)}%
				<input type="range" min="0" max="1" step="0.05" bind:value={volume} />
			</label>
		</div>

		<div class="flex flex-wrap gap-2">
			{#each soundEntries as [name, sound] (name)}
				{@render soundRow(name, sound)}
			{/each}
		</div>
	</div>
</SoundProvider>
