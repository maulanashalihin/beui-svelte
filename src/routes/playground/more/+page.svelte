<script lang="ts">
	import { Bell, Plus, Trash2 } from 'lucide-svelte';
	import ColorSelector from '$lib/components/motion/color-selector.svelte';
	import ColorSelectorItem from '$lib/components/motion/color-selector-item.svelte';
	import ColorSelectorLabel from '$lib/components/motion/color-selector-label.svelte';
	import ColorSelectorList from '$lib/components/motion/color-selector-list.svelte';
	import ExpandableButton from '$lib/components/motion/expandable-button.svelte';
	import ExpandableChip from '$lib/components/motion/expandable-chip.svelte';
	import Loader from '$lib/components/motion/loader.svelte';
	import Parallax from '$lib/components/motion/parallax.svelte';
	import ScrollProgress from '$lib/components/motion/scroll-progress.svelte';
	import ScrollReveal from '$lib/components/motion/scroll-reveal.svelte';
	import ScrollTo from '$lib/components/motion/scroll-to.svelte';
	import ShaderBackground from '$lib/components/motion/shader-background.svelte';
	import SmoothScroll from '$lib/components/motion/smooth-scroll.svelte';

	let color = $state('violet');
	let deleted = $state(0);

	const COLORS = [
		{ value: 'red', color: '#e5484d', label: 'Red' },
		{ value: 'orange', color: '#f76b15', label: 'Orange' },
		{ value: 'amber', color: '#ffb224', label: 'Amber' },
		{ value: 'green', color: '#30a46c', label: 'Green' },
		{ value: 'teal', color: '#12a594', label: 'Teal' },
		{ value: 'sky', color: '#0090ff', label: 'Sky' },
		{ value: 'violet', color: '#6e56cf', label: 'Violet' },
		{ value: 'pink', color: '#d6409f', label: 'Pink' }
	];

	const LOADERS = [
		'spinner', 'dots', 'bars', 'dot-matrix', 'dither', 'ascii', 'ascii-line',
		'ascii-braille', 'ascii-blocks', 'ascii-bounce', 'morph', 'comet',
		'scramble', 'metaballs', 'newton', 'helix', 'percent'
	] as const;
</script>

{#snippet plusIcon()}<Plus class="size-4" />{/snippet}
{#snippet bellIcon()}<Bell class="size-4" />{/snippet}
{#snippet trashIcon()}<Trash2 class="size-4" />{/snippet}

<svelte:head><title>More components — beUI Svelte playground</title></svelte:head>

<SmoothScroll>
	<ScrollProgress />
	<div class="mx-auto w-full max-w-3xl px-6 py-10">
		<h1 class="text-2xl font-semibold tracking-tight">More components</h1>

		<div class="mt-10 flex flex-col gap-14">
			<section id="color-selector" class="flex flex-col gap-3">
				<h2 class="text-sm font-medium text-neutral-500">Color selector — selected: {color}</h2>
				<ColorSelector bind:value={color} name="demo-color">
					<ColorSelectorLabel>Pick a color</ColorSelectorLabel>
					<ColorSelectorList>
						{#each COLORS as c (c.value)}
							<ColorSelectorItem value={c.value} color={c.color} label={c.label} />
						{/each}
					</ColorSelectorList>
				</ColorSelector>
			</section>

			<section id="expandable-button" class="flex flex-col gap-3">
				<h2 class="text-sm font-medium text-neutral-500">Expandable controls</h2>
				<div class="flex flex-wrap items-center gap-3">
					<ExpandableButton icon={plusIcon} label="New item" aria-label="New item" />
					<ExpandableChip
						label="Notify"
						actionIcon={bellIcon}
						actionLabel="Enable notifications"
						onAction={() => deleted++}
					/>
					<ExpandableChip
						label="Delete"
						actionIcon={trashIcon}
						actionLabel="Confirm delete"
						onAction={() => deleted++}
					/>
				</div>
				<p class="text-xs text-neutral-400">Chip actions run: {deleted}</p>
			</section>

			<section id="loader" class="flex flex-col gap-6">
				<h2 class="text-sm font-medium text-neutral-500">Loaders</h2>
				<div class="flex flex-wrap items-end gap-x-8 gap-y-6">
					{#each LOADERS as variant (variant)}
						<div class="flex flex-col items-center gap-2">
							<Loader {variant} size={36} />
							<span class="text-[11px] text-neutral-400">{variant}</span>
						</div>
					{/each}
				</div>
			</section>

			<section id="shader-background" class="flex flex-col gap-3">
				<h2 class="text-sm font-medium text-neutral-500">Shader background — mesh-gradient</h2>
				<div class="h-40 w-full max-w-md overflow-hidden rounded-2xl">
					<ShaderBackground variant="mesh-gradient" />
				</div>
			</section>

			<section class="flex flex-col gap-6">
				<h2 class="text-sm font-medium text-neutral-500">
					Scroll — smooth provider above, progress bar on top; parallax + reveal below
				</h2>
				<ScrollReveal>
					<div class="rounded-2xl border border-border bg-card p-5">
						<p class="font-medium">Revealed on scroll</p>
						<p class="text-sm text-neutral-500">This card slid in when it entered the viewport.</p>
					</div>
				</ScrollReveal>
				<Parallax speed={0.25}>
					<div class="rounded-2xl bg-primary p-6 text-primary-foreground">
						<p class="font-medium">Parallax foreground</p>
						<p class="text-sm opacity-80">Drifts slower than the page around it.</p>
					</div>
				</Parallax>
				<ScrollTo to={0} class="self-start rounded-full bg-neutral-900 px-4 py-2 text-sm text-white">
					Back to top
				</ScrollTo>
			</section>
		</div>
	</div>
</SmoothScroll>
