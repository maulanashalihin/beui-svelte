<script lang="ts">
	import MorphingSearchChips from '$lib/components/motion/morphing-search-chips.svelte';

	const tiles = [
		'from-rose-400/40 to-orange-300/30',
		'from-sky-400/40 to-blue-400/30',
		'from-emerald-400/40 to-teal-300/30',
		'from-amber-300/40 to-rose-300/30',
		'from-pink-400/40 to-rose-300/30',
		'from-teal-300/40 to-sky-300/30'
	];
</script>

<svelte:head><title>Morphing search chips — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Morphing search chips</h1>
<p class="mt-2 text-sm text-neutral-500">
	Filter chips inside a glass search bar; focus grows the suggestions panel out of the bar.
</p>

<section class="mt-10 flex flex-col items-center gap-3">
	<div
		class="relative flex h-[440px] w-full max-w-2xl flex-col justify-end overflow-hidden rounded-3xl border border-border bg-muted/40 p-4"
	>
		<div aria-hidden="true" class="absolute inset-4 grid grid-cols-3 gap-3 opacity-80">
			{#each tiles as tile (tile)}
				<div class="rounded-2xl bg-gradient-to-br {tile}"></div>
			{/each}
		</div>
		<MorphingSearchChips
			class="mx-auto"
			placeholder="Search inspiration"
			label="Search inspiration"
			defaultChips={['onboarding']}
			defaultRecents={['dashboards', 'empty states', 'pricing pages']}
			storageKey="beui:morphing-search-chips:recents"
			maxChips={4}
			suggestions={[
				'dashboards',
				'data tables',
				'dark mode',
				'empty states',
				'onboarding',
				'pricing pages',
				'settings',
				'sign in'
			]}
		/>
	</div>
</section>
