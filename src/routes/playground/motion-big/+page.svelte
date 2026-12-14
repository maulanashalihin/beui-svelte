<script lang="ts">
	import { Circle, FileText, Layers, Palette, Rocket } from 'lucide-svelte';
	import ArcPicker, { type ArcPickerSide } from '$lib/components/motion/arc-picker.svelte';
	import Bookshelf, { type BookshelfBook } from '$lib/components/motion/bookshelf.svelte';
	import MorphingLightbox from '$lib/components/motion/morphing-lightbox.svelte';
	import ImageViewerCaption from '$lib/components/motion/morphing-lightbox/caption.svelte';
	import ImageViewerClose from '$lib/components/motion/morphing-lightbox/close.svelte';
	import ImageViewerContent from '$lib/components/motion/morphing-lightbox/content.svelte';
	import ImageViewerCounter from '$lib/components/motion/morphing-lightbox/counter.svelte';
	import ImageViewerGallery from '$lib/components/motion/morphing-lightbox/gallery.svelte';
	import ImageViewerNext from '$lib/components/motion/morphing-lightbox/next.svelte';
	import ImageViewerPrevious from '$lib/components/motion/morphing-lightbox/previous.svelte';
	import ImageViewerThumbnail from '$lib/components/motion/morphing-lightbox/thumbnail.svelte';
	import SortableList from '$lib/components/motion/sortable-list.svelte';
	import SortableListGroup from '$lib/components/motion/sortable-list/group.svelte';
	import SortableListHandle from '$lib/components/motion/sortable-list/handle.svelte';
	import SortableListItem from '$lib/components/motion/sortable-list/item.svelte';
	import SortableListItemContent from '$lib/components/motion/sortable-list/item-content.svelte';
	import SortableListUndo from '$lib/components/motion/sortable-list/undo.svelte';
	import Switch from '$lib/components/motion/switch.svelte';

	const BOOKS: BookshelfBook[] = [
		{ id: 'walden', title: 'Walden', author: 'Henry David Thoreau', color: '#5b6248', thickness: 38 },
		{ id: 'meditations', title: 'Meditations', author: 'Marcus Aurelius', color: '#2f3a4a', thickness: 34 },
		{ id: 'art-of-war', title: 'The Art of War', author: 'Sun Tzu', color: '#b5452f', thickness: 28 },
		{ id: 'middlemarch', title: 'Middlemarch', author: 'George Eliot', color: '#e3d7b8', thickness: 52 },
		{ id: 'moby-dick', title: 'Moby-Dick', author: 'Herman Melville', color: '#1f4e79', thickness: 48 },
		{ id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', color: '#3b3b3b', thickness: 36 },
		{ id: 'the-prince', title: 'The Prince', author: 'Niccolò Machiavelli', color: '#d9a93f', thickness: 30 },
		{ id: 'leaves-of-grass', title: 'Leaves of Grass', author: 'Walt Whitman', color: '#3f6b4f', thickness: 42 },
		{ id: 'on-liberty', title: 'On Liberty', author: 'John Stuart Mill', color: '#8a8174', thickness: 32 },
		{ id: 'the-odyssey', title: 'The Odyssey', author: 'Homer', color: '#7a3b2e', thickness: 46 }
	];
	let bookSound = $state(true);

	const SIDES = ['top', 'bottom', 'left', 'right'] as const;
	const OPTIONS = [
		{ value: 'first-light', label: 'First light' },
		{ value: 'dawn', label: 'Dawn' },
		{ value: 'daybreak', label: 'Daybreak' },
		{ value: 'sunrise', label: 'Sunrise' },
		{ value: 'early-morning', label: 'Early morning' },
		{ value: 'morning', label: 'Morning' },
		{ value: 'late-morning', label: 'Late morning' },
		{ value: 'midday', label: 'Midday' },
		{ value: 'noon', label: 'Noon' },
		{ value: 'afternoon', label: 'Afternoon' },
		{ value: 'golden-hour', label: 'Golden hour' },
		{ value: 'sunset', label: 'Sunset' },
		{ value: 'blue-hour', label: 'Blue hour' },
		{ value: 'dusk', label: 'Dusk' },
		{ value: 'twilight', label: 'Twilight' },
		{ value: 'evening', label: 'Evening' },
		{ value: 'nightfall', label: 'Nightfall' },
		{ value: 'night', label: 'Night' },
		{ value: 'late-night', label: 'Late night' },
		{ value: 'midnight', label: 'Midnight' },
		{ value: 'deep-night', label: 'Deep night' },
		{ value: 'starlight', label: 'Starlight' }
	];
	let arcValue = $state('golden-hour');
	let arcSide = $state<ArcPickerSide>('right');

	const tasks = [
		{
			id: 'research',
			title: 'Collect references',
			detail: 'Find the right direction',
			icon: FileText,
			color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
		},
		{
			id: 'design',
			title: 'Explore the visual system',
			detail: 'Type, color, and composition',
			icon: Palette,
			color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
		},
		{
			id: 'build',
			title: 'Build the first prototype',
			detail: 'Make the interaction tangible',
			icon: Layers,
			color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
		},
		{
			id: 'ship',
			title: 'Ship something useful',
			detail: 'Polish the details and release',
			icon: Rocket,
			color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
		}
	];
	let taskItems = $state(tasks);

	const images = [
		{
			id: 'architecture',
			src: 'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Sculptural architecture',
			width: 1600,
			height: 2000,
			caption: '01 / Form and light'
		},
		{
			id: 'landscape',
			src: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Open landscape',
			width: 1600,
			height: 2000,
			caption: '02 / A little room to breathe'
		},
		{
			id: 'workspace',
			src: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Light-filled workspace',
			width: 1600,
			height: 2000,
			caption: '03 / Places to make things'
		}
	];
</script>

<svelte:head><title>Motion big — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Big motion components</h1>

<section class="mt-12 flex flex-col items-center gap-3">
	<div class="flex w-full flex-col items-center gap-3 p-2">
		<Bookshelf books={BOOKS} defaultValue="middlemarch" sound={bookSound} class="w-full" />
		<p class="text-xs text-muted-foreground">
			Click a book to pull it out. Arrow keys browse the shelf.
		</p>
		<Switch bind:checked={bookSound} label="Sound" class="origin-center scale-[0.85] [&_label]:text-sm" />
	</div>
</section>

<section class="mt-16">
	<div class="w-full max-w-xl py-5">
		<fieldset class="flex flex-wrap items-center justify-center gap-1 px-4">
			<legend class="sr-only">Curve side</legend>
			{#each SIDES as direction (direction)}
				<button
					type="button"
					aria-pressed={arcSide === direction}
					onclick={() => (arcSide = direction)}
					class="rounded-full px-3 py-1 text-sm capitalize {arcSide === direction
						? 'bg-secondary text-secondary-foreground'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{direction}
				</button>
			{/each}
		</fieldset>
		<div class="my-8 flex min-h-[432px] items-center sm:my-10">
			<ArcPicker
				options={OPTIONS}
				bind:value={arcValue}
				aria-label="Time of day"
				side={arcSide}
				radius={260}
				visibleCount={9}
				itemHeight={48}
			/>
		</div>
		<p class="px-6 text-center text-xs text-muted-foreground">
			Drag {arcSide === 'top' || arcSide === 'bottom' ? 'horizontally' : 'vertically'}, scroll or
			use the arrow keys. Selected: {arcValue}
		</p>
	</div>
</section>

<section class="mt-16 w-full max-w-md">
	<div class="mb-5 flex items-end justify-between gap-4 px-1">
		<div>
			<p
				class="mb-1 text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase"
			>
				In the studio
			</p>
			<h3 class="text-lg font-medium tracking-tight">Make room for what matters.</h3>
		</div>
		<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
			{String(taskItems.length).padStart(2, '0')} tasks
		</span>
	</div>
	<SortableList bind:items={taskItems} label="Studio priorities" getItemLabel={(item) => item.title}>
		{#snippet children(listItems)}
			<SortableListGroup>
				{#each listItems as item, index (item.id)}
					{@const Icon = item.icon}
					<SortableListItem id={item.id}>
						<SortableListHandle />
						<SortableListItemContent>
							<div class="flex items-center gap-3">
								<span
									class="flex size-10 shrink-0 items-center justify-center rounded-full {item.color}"
								>
									<Icon size={18} aria-hidden="true" />
								</span>
								<div class="min-w-0 flex-1">
									<p class="text-sm font-medium">{item.title}</p>
									<p class="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
								</div>
								<span class="text-[11px] text-muted-foreground tabular-nums">
									{String(index + 1).padStart(2, '0')}
								</span>
								<Circle size={14} class="text-border" aria-hidden="true" />
							</div>
						</SortableListItemContent>
					</SortableListItem>
				{/each}
			</SortableListGroup>
			<SortableListUndo />
		{/snippet}
	</SortableList>
</section>

{#snippet viewerHeader()}
	<ImageViewerCounter />
	<ImageViewerClose />
{/snippet}

<section class="mt-16 w-full max-w-xl">
	<div class="mb-5 flex items-end justify-between gap-3">
		<div>
			<p
				class="mb-1 text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase"
			>
				Collected moments
			</p>
			<h3 class="text-lg font-medium tracking-tight">Look a little closer.</h3>
		</div>
		<span class="text-xs text-muted-foreground">3 photographs</span>
	</div>
	<MorphingLightbox {images} label="Collected photographs">
		<ImageViewerGallery class="grid-cols-3 gap-2 sm:gap-3">
			{#each images as image (image.id)}
				<ImageViewerThumbnail imageId={image.id} />
			{/each}
		</ImageViewerGallery>
		<ImageViewerContent header={viewerHeader}>
			<ImageViewerPrevious />
			<ImageViewerCaption />
			<ImageViewerNext />
		</ImageViewerContent>
	</MorphingLightbox>
	<p class="mt-4 text-xs text-muted-foreground">
		Open a photograph. Swipe or use the arrows to explore.
	</p>
</section>
