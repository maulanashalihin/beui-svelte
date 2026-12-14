<script lang="ts">
	import {
		Check,
		Clock3,
		FileText,
		Flag,
		Mail,
		Pin,
		RotateCcw,
		RotateCw,
		Trash2,
		UserRound
	} from 'lucide-svelte';
	import CardFolder from '$lib/components/motion/card-folder.svelte';
	import DigitSwap from '$lib/components/motion/digit-swap.svelte';
	import InfiniteMasonry from '$lib/components/motion/infinite-masonry.svelte';
	import NotificationStack from '$lib/components/motion/notification-stack.svelte';
	import type { NotificationStackItem } from '$lib/components/motion/notification-stack.svelte';
	import ProjectFolder from '$lib/components/motion/project-folder.svelte';
	import type { ProjectFolderPreview } from '$lib/components/motion/project-folder.svelte';
	import SwipeDeck from '$lib/components/motion/swipe-deck.svelte';
	import type { SwipeDeckItem } from '$lib/components/motion/swipe-deck.svelte';
	import SwipeableList from '$lib/components/motion/swipeable-list.svelte';
	import type {
		SwipeableListItem,
		SwipeAction
	} from '$lib/components/motion/swipeable-list.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	type Stay = SwipeDeckItem & {
		place: string;
		price: string;
		image: string;
		alt: string;
	};

	const stays: Stay[] = [
		{
			id: 'lake-cabin',
			label: 'Lake Cabin',
			place: 'Lofoten, Norway',
			price: '$180 night',
			image:
				'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=720&h=960&q=80',
			alt: 'A lakeside cabin beneath mountains, reflected in the water'
		},
		{
			id: 'studio-loft',
			label: 'Studio Loft',
			place: 'Lisbon, Portugal',
			price: '$95 night',
			image:
				'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=720&h=960&q=80',
			alt: 'Bright open-plan studio with long desks and plants'
		},
		{
			id: 'concrete-house',
			label: 'Concrete House',
			place: 'Valencia, Spain',
			price: '$240 night',
			image:
				'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=720&h=960&q=80',
			alt: 'Sculptural architecture'
		},
		{
			id: 'valley-retreat',
			label: 'Valley Retreat',
			place: 'Dolomites, Italy',
			price: '$160 night',
			image:
				'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=720&h=960&q=80',
			alt: 'Open landscape'
		}
	];

	const leftActions: SwipeAction[] = [
		{ id: 'done', label: 'Done', icon: checkIcon, tone: 'success' },
		{ id: 'pin', label: 'Pin', icon: pinIcon, tone: 'primary' }
	];
	const rightActions: SwipeAction[] = [
		{ id: 'later', label: 'Later', icon: clockIcon, tone: 'warning' },
		{ id: 'trash', label: 'Trash', icon: trashIcon, tone: 'danger' }
	];

	const initialQueueItems: SwipeableListItem[] = [
		{
			id: 'brief',
			title: 'Launch brief',
			description: 'Finalize the announcement copy',
			meta: '9:41',
			leading: fileLeading,
			leftActions,
			rightActions
		},
		{
			id: 'feedback',
			title: 'Client feedback',
			description: 'Three comments need a response',
			meta: '11:08',
			leading: mailLeading,
			leftActions,
			rightActions
		},
		{
			id: 'review',
			title: 'Design review',
			description: 'Check spacing before handoff',
			meta: '13:20',
			leading: userLeading,
			leftActions,
			rightActions
		},
		{
			id: 'incident',
			title: 'Flagged run',
			description: 'Retry queue has one failed job',
			meta: 'Now',
			leading: flagLeading,
			leftActions,
			rightActions
		}
	];

	let queueItems = $state<SwipeableListItem[]>(initialQueueItems);
	let lastAction = $state('Ready');

	const notifications: NotificationStackItem[] = [
		{
			id: 'import-failed',
			title: 'Orders import failed',
			description: '42s · TimeoutError at Step 2',
			trailing: retryTrailing
		},
		{
			id: 'sla-breach',
			title: 'SLA breach',
			description: '2m 11s · Data enrichment'
		},
		{
			id: 'sync-fixed',
			title: 'Product sync auto-fixed',
			description: '5m · 404 on GET /products'
		}
	];

	type GalleryItem = {
		id: string;
		title: string;
		category: string;
		image: string;
		imageHeight: number;
	};

	const PAGE_SIZE = 6;
	const MAX_ITEMS = 42;

	const gallerySource = [
		{
			title: 'Soft geometry',
			category: 'Architecture',
			image:
				'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=720&q=80',
			imageHeight: 260
		},
		{
			title: 'Open horizon',
			category: 'Landscape',
			image:
				'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=720&q=80',
			imageHeight: 190
		},
		{
			title: 'Working rhythm',
			category: 'Workspace',
			image:
				'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=720&q=80',
			imageHeight: 230
		},
		{
			title: 'Shared table',
			category: 'Studio',
			image:
				'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=720&q=80',
			imageHeight: 300
		},
		{
			title: 'In session',
			category: 'People',
			image:
				'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=720&q=80',
			imageHeight: 210
		},
		{
			title: 'After hours',
			category: 'Office',
			image:
				'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=720&q=80',
			imageHeight: 280
		}
	] as const;

	function createGalleryItems(start: number, count: number): GalleryItem[] {
		return Array.from({ length: count }, (_, offset) => {
			const index = start + offset;
			const source = gallerySource[index % gallerySource.length];
			return {
				...source,
				id: `gallery-${index}`,
				title: `${source.title} ${Math.floor(index / gallerySource.length) + 1}`
			};
		});
	}

	let galleryItems = $state<GalleryItem[]>(createGalleryItems(0, 12));
	let galleryLoading = $state(false);
	const galleryHasMore = $derived(galleryItems.length < MAX_ITEMS);

	async function loadMoreGallery() {
		if (galleryLoading || !galleryHasMore) return;
		galleryLoading = true;
		await new Promise((resolve) => setTimeout(resolve, 650));
		const count = Math.min(PAGE_SIZE, MAX_ITEMS - galleryItems.length);
		if (count > 0) {
			galleryItems = [...galleryItems, ...createGalleryItems(galleryItems.length, count)];
		}
		galleryLoading = false;
	}

	const folderPreviews: ProjectFolderPreview[] = [
		{ id: 'moss', content: mossPreview },
		{ id: 'clay', content: clayPreview },
		{ id: 'sky', content: skyPreview },
		{ id: 'rose', content: rosePreview },
		{ id: 'sand', content: sandPreview }
	];

	let detailsVisible = $state(false);
	const CARD_NUMBER = '3745 6987 4096 0806';
	const MASKED_CARD_NUMBER = '•••• •••• •••• 0806';
	const CONTOUR_RADII = Array.from({ length: 18 }, (_, index) => 72 + index * 24);
</script>

{#snippet stayCard(stay: Stay)}
	<div class="relative size-full">
		<img src={stay.image} alt={stay.alt} draggable={false} class="size-full object-cover" />
		<div
			class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white"
		>
			<p class="text-sm font-semibold">{stay.label}</p>
			<p class="text-xs text-white/80">{stay.place} · {stay.price}</p>
		</div>
	</div>
{/snippet}

{#snippet checkIcon()}<Check class="h-4 w-4" />{/snippet}
{#snippet pinIcon()}<Pin class="h-4 w-4" />{/snippet}
{#snippet clockIcon()}<Clock3 class="h-4 w-4" />{/snippet}
{#snippet trashIcon()}<Trash2 class="h-4 w-4" />{/snippet}

{#snippet fileLeading()}
	<div
		class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"
	>
		<FileText class="h-4 w-4" />
	</div>
{/snippet}
{#snippet mailLeading()}
	<div
		class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"
	>
		<Mail class="h-4 w-4" />
	</div>
{/snippet}
{#snippet userLeading()}
	<div
		class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"
	>
		<UserRound class="h-4 w-4" />
	</div>
{/snippet}
{#snippet flagLeading()}
	<div
		class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"
	>
		<Flag class="h-4 w-4" />
	</div>
{/snippet}

{#snippet retryTrailing()}
	<span class="inline-flex items-center gap-1 text-amber-500 dark:text-amber-400">
		<RotateCw class="h-3.5 w-3.5" aria-hidden="true" />
		2
	</span>
{/snippet}

{#snippet galleryCard(item: GalleryItem)}
	<figure class="overflow-hidden rounded-2xl border border-border bg-card">
		<div class="relative w-full overflow-hidden" style="height: {item.imageHeight}px;">
			<img
				src={item.image}
				alt={item.title}
				loading="lazy"
				decoding="async"
				class="absolute inset-0 size-full object-cover"
			/>
		</div>
		<figcaption class="flex items-start justify-between gap-3 p-3">
			<p class="text-sm font-medium text-foreground">{item.title}</p>
			<p
				class="shrink-0 text-[11px] tracking-wider text-muted-foreground uppercase"
			>
				{item.category}
			</p>
		</figcaption>
	</figure>
{/snippet}

{#snippet folderTile(colorClass: string, mark: string)}
	<span class="relative block h-full w-full {colorClass}">
		<span class="absolute top-3 left-3 h-2 w-8 rounded-full bg-black/15"></span>
		<span class="absolute inset-x-3 top-8 h-px bg-black/10"></span>
		<span class="absolute inset-x-3 top-11 h-px bg-black/10"></span>
		<span class="absolute right-3 bottom-3 text-sm font-medium text-black/50">{mark}</span>
	</span>
{/snippet}
{#snippet mossPreview()}{@render folderTile('bg-emerald-200', 'A')}{/snippet}
{#snippet clayPreview()}{@render folderTile('bg-orange-200', 'B')}{/snippet}
{#snippet skyPreview()}{@render folderTile('bg-sky-200', 'C')}{/snippet}
{#snippet rosePreview()}{@render folderTile('bg-rose-200', 'D')}{/snippet}
{#snippet sandPreview()}{@render folderTile('bg-amber-100', 'E')}{/snippet}

{#snippet cardArtwork()}
	<span
		class="relative block h-full w-full overflow-hidden bg-[linear-gradient(135deg,#383a38_0%,#202120_48%,#111211_100%)] text-white"
	>
		<svg aria-hidden="true" viewBox="0 0 640 404" class="absolute inset-0 h-full w-full">
			{#each CONTOUR_RADII as radius, index (radius)}
				<!-- The concentric contours deliberately begin outside the card so
					their cropped curves read like the reference artwork. -->
				<circle
					cx="-20"
					cy="-28"
					r={radius}
					fill="none"
					stroke="currentColor"
					stroke-opacity={0.32 - index * 0.009}
					stroke-width="1.5"
				/>
			{/each}
		</svg>

		<span
			class="absolute inset-0 bg-[radial-gradient(circle_at_78%_8%,rgb(255_255_255/0.11),transparent_32%)]"
		></span>

		<span class="absolute top-[8%] left-[6%] flex flex-col gap-2">
			<span class="text-[11px] font-medium tracking-[0.22em] text-white/55 uppercase">
				Saurabh Chauhan
			</span>
			<DigitSwap
				value={detailsVisible ? CARD_NUMBER : MASKED_CARD_NUMBER}
				animationKey={detailsVisible ? 'revealed' : 'masked'}
				direction={detailsVisible ? 'up' : 'down'}
				suffixLength={4}
				glyphClass={detailsVisible ? 'text-white/90' : 'text-white/65'}
				suffixClass="text-white/90"
				class="font-mono text-xs tracking-[0.13em]"
			/>
		</span>

		<span
			class="absolute top-[8%] right-[7%] h-[20%] w-[13%] overflow-hidden rounded-[18%] border border-black/30 bg-[linear-gradient(135deg,#f2f0ea_0%,#b9b7b1_45%,#e4e1d9_100%)]"
		>
			<span class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/30"></span>
			<span class="absolute inset-x-0 top-1/3 h-px bg-black/30"></span>
			<span class="absolute inset-x-0 bottom-1/3 h-px bg-black/30"></span>
			<span
				class="absolute top-1/2 left-0 h-[34%] w-[28%] -translate-y-1/2 rounded-r-[35%] border border-l-0 border-black/30"
			></span>
			<span
				class="absolute top-1/2 right-0 h-[34%] w-[28%] -translate-y-1/2 rounded-l-[35%] border border-r-0 border-black/30"
			></span>
		</span>

		<span
			class="absolute bottom-[9%] left-[6%] flex items-center gap-2 text-lg font-medium tracking-[-0.04em]"
		>
			beUI <span class="block size-2.5 rotate-45 rounded-[2px] bg-white/85"></span>
		</span>

		<span class="absolute right-[7%] bottom-[10%] flex items-end gap-5">
			<span class="flex flex-col gap-1">
				<span class="text-[11px] font-medium tracking-[0.16em] text-white/40 uppercase">
					Expiry
				</span>
				<span class="text-xs font-medium text-white/90 tabular-nums">08/29</span>
			</span>
			<span class="flex flex-col gap-1">
				<span class="text-[11px] font-medium tracking-[0.16em] text-white/40 uppercase">
					CVV
				</span>
				<DigitSwap
					value={detailsVisible ? '123' : '•••'}
					animationKey={detailsVisible ? 'revealed' : 'masked'}
					direction={detailsVisible ? 'up' : 'down'}
					class="font-mono text-xs font-medium text-white/90"
				/>
			</span>
		</span>
	</span>
{/snippet}

<svelte:head><title>Blocks B — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Blocks B</h1>
<p class="mt-2 text-sm text-neutral-500">
	Swipe deck, swipeable list, notification stack, infinite masonry and the two folders.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col items-center gap-16">
		<section class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Swipe deck</h2>
			<SwipeDeck items={stays} sound renderCard={stayCard} />
		</section>

		<section class="flex w-full flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Swipeable list</h2>
			<div class="flex min-h-96 w-full items-center justify-center">
				<div class="w-full max-w-sm rounded-3xl border border-border bg-background p-2 shadow-2xl">
					<div class="mb-3 flex items-center justify-between px-2">
						<div>
							<p class="text-sm font-medium text-foreground">Priority queue</p>
							<p class="text-xs text-muted-foreground">{lastAction}</p>
						</div>
						<button
							type="button"
							onclick={() => {
								queueItems = initialQueueItems;
								lastAction = 'Queue restored';
							}}
							class="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
						>
							<RotateCcw class="h-3.5 w-3.5" />
							Reset
						</button>
					</div>

					<SwipeableList
						items={queueItems}
						onAction={(payload) => {
							const actionLabel =
								typeof payload.action.label === 'string' ? payload.action.label : '';
							const itemTitle =
								typeof payload.item.title === 'string' ? payload.item.title : '';
							lastAction = `${actionLabel} · ${itemTitle}`;
							if (payload.action.id === 'trash') {
								queueItems = queueItems.filter((entry) => entry.id !== payload.item.id);
							}
						}}
					/>

					<div
						class="mt-3 mb-1 flex items-center justify-between px-2 text-[11px] font-medium text-muted-foreground"
					>
						<span>{queueItems.length} open</span>
						<span>Today</span>
					</div>
				</div>
			</div>
		</section>

		<section class="flex w-full flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Notification stack</h2>
			<div class="flex w-full items-center justify-center pt-52 pb-6">
				<NotificationStack items={notifications} />
			</div>
		</section>

		<section class="flex w-full flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Infinite masonry</h2>
			<div class="w-full max-w-5xl">
				<div class="mb-3 flex items-end justify-between gap-4 px-1">
					<div>
						<p class="text-sm font-medium text-foreground">Visual index</p>
						<p class="mt-0.5 text-xs text-muted-foreground">Scroll to load the next page</p>
					</div>
					<p class="font-mono text-xs text-muted-foreground tabular-nums">
						{galleryItems.length} items
					</p>
				</div>

				<InfiniteMasonry
					items={galleryItems}
					getItemKey={(item) => item.id}
					renderItem={galleryCard}
					onLoadMore={loadMoreGallery}
					hasMore={galleryHasMore}
					loading={galleryLoading}
					estimateSize={(item) => item.imageHeight + 66}
					ariaLabel="Visual inspiration gallery"
					class="h-[34rem]"
				/>
			</div>
		</section>

		<section class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Project folder</h2>
			<div class="flex min-h-80 w-full items-center justify-center px-6 py-10">
				<ProjectFolder
					title="Brand direction"
					description="Updated recently"
					count={5}
					previews={folderPreviews}
					onClick={() => {}}
				/>
			</div>
		</section>

		<section class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Card folder</h2>
			<div class="flex min-h-72 w-full items-center justify-center px-6 py-9">
				<CardFolder
					title="Saurabh Chauhan"
					cardNumber={CARD_NUMBER}
					expiry="08/29"
					cvv="123"
					bind:detailsVisible
					card={cardArtwork}
				/>
			</div>
		</section>
	</div>
</SoundProvider>
