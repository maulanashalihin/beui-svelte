<script lang="ts">
	import RangeSlider from '$lib/components/motion/range-slider.svelte';
	import FluidSlider from '$lib/components/motion/range-slider-fluid.svelte';
	import WaveSlider from '$lib/components/motion/range-slider-wave.svelte';
	import BubbleSlider from '$lib/components/motion/range-slider-bubble.svelte';
	import RulerSlider from '$lib/components/motion/range-slider-ruler.svelte';
	import InlineSlider from '$lib/components/motion/range-slider-inline.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	let stepped = $state(65);
	let fluid = $state(42);
	let wave = $state(55);
	let bubble = $state(35);
	let ruler = $state(72);
	let inline = $state(40);
</script>

<svelte:head><title>Sliders — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Range sliders</h1>
<p class="mt-2 text-sm text-neutral-500">Drag each track, or focus a handle and use arrow keys. Sound on.</p>

<SoundProvider>
	<div class="mt-10 flex max-w-md flex-col gap-10">
		<section id="range-slider" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Stepped — {stepped}</h2>
			<RangeSlider bind:value={stepped} sound aria-label="Stepped volume" />
		</section>

		<section id="range-slider-fluid" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Fluid</h2>
			<FluidSlider bind:value={fluid} label="Opacity" sound aria-label="Opacity" />
		</section>

		<section id="range-slider-wave" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Wave — {wave}</h2>
			<WaveSlider bind:value={wave} sound aria-label="Wave volume" />
		</section>

		<section id="range-slider-bubble" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Bubble — drag fast and watch it lean</h2>
			<BubbleSlider bind:value={bubble} sound aria-label="Bubble volume" format={(v) => `${v}%`} />
		</section>

		<section id="range-slider-ruler" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Ruler — flick it</h2>
			<RulerSlider bind:value={ruler} min={0} max={100} step={0.5} unit="kg" sound aria-label="Weight" />
		</section>

		<section id="range-slider-inline" class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-neutral-500">Inline — thumb parts around labels</h2>
			<InlineSlider bind:value={inline} label="Brightness" sound aria-label="Brightness" />
		</section>
	</div>
</SoundProvider>
