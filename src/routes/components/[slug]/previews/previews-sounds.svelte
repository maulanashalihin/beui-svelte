<script lang="ts">
	import { Play } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import * as Sounds from '$lib/sounds/index';
	import { useSound } from '$lib/hooks/use-sound.svelte';
	import type { Sound } from '$lib/sounds/engine';

	const SOUND_BY_SLUG: Record<string, Sound> = {};
	for (const [name, value] of Object.entries(Sounds)) {
		if (
			name.endsWith('Sound') &&
			value !== null &&
			typeof value === 'object' &&
			'play' in (value as Sound)
		) {
			const base = name
				.replace(/Sound$/, '')
				.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
				.toLowerCase();
			SOUND_BY_SLUG[`${base}-sound`] = value as Sound;
		}
	}

	const SLUGS = new Set([...Object.keys(SOUND_BY_SLUG), 'sound-kit']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => {
		matched = SLUGS.has(slug);
	});

	const sound = $derived(SOUND_BY_SLUG[slug]);
	const play = useSound(untrack(() => sound ?? Sounds.pressSound));
	const label = $derived(
		slug === 'sound-kit'
			? 'Play the press sound'
			: `Play ${slug.replace(/-sound$/, '')} sound`
	);
</script>

{#if SLUGS.has(slug)}
	<button
		type="button"
		onclick={() => play()}
		class="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
	>
		<Play class="size-4" />
		{label}
	</button>
{/if}
