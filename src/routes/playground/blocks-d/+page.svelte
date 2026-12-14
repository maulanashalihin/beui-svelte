<script lang="ts">
	import { onMount } from 'svelte';
	import AttachmentUpload, {
		type AttachmentUploadItem
	} from '$lib/components/motion/attachment-upload.svelte';
	import AvailabilityScheduler, {
		defaultWeek,
		type WeekAvailability
	} from '$lib/components/motion/availability-scheduler.svelte';
	import BloomMenu from '$lib/components/motion/bloom-menu.svelte';
	import CardDealer, { type CardDealerCard } from '$lib/components/motion/card-dealer.svelte';
	import FileUpload, {
		type FileUploadItem,
		type FileUploadVariant
	} from '$lib/components/motion/file-upload.svelte';
	import FlightSeatMap, {
		type SeatMapLayout,
		type SeatPassenger,
		type SeatSelection
	} from '$lib/components/motion/flight-seat-map.svelte';
	import KnockoutBracket, {
		ROUNDS as BRACKET_ROUNDS,
		THIRD_PLACE
	} from '$lib/components/motion/knockout-bracket.svelte';
	import KnockoutWheel, {
		ROUNDS as WHEEL_ROUNDS
	} from '$lib/components/motion/knockout-wheel.svelte';
	import PredictionMarket, {
		type PredictionMarketOrderValue
	} from '$lib/components/motion/prediction-market.svelte';
	import PredictionMarketCard from '$lib/components/motion/prediction-market-card.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	// ── Card dealer ────────────────────────────────────────────────────────────
	const SUITS = [
		{ key: 'spades', symbol: '♠', red: false },
		{ key: 'hearts', symbol: '♥', red: true },
		{ key: 'clubs', symbol: '♣', red: false },
		{ key: 'diamonds', symbol: '♦', red: true }
	] as const;
	const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
	const RANK_NAMES: Record<string, string> = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };
	const HAND_LIMIT = 13;

	type PlayingCard = CardDealerCard & { rank: number; suit: number };

	// Seeded, so the server and the first client render agree on the deck order.
	function shuffle<T>(items: T[], seed: number) {
		const out = [...items];
		let seedState = seed;
		for (let i = out.length - 1; i > 0; i--) {
			seedState = (seedState * 1103515245 + 12345) % 2147483648;
			const j = seedState % (i + 1);
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	}

	function createDeck(): PlayingCard[] {
		const cards = SUITS.flatMap((suit, s) =>
			RANKS.map((rank, r) => ({
				id: `${rank}-${suit.key}`,
				zone: 'deck' as const,
				label: `${RANK_NAMES[rank] ?? rank} of ${suit.key}`,
				rank: r,
				suit: s
			}))
		);
		return shuffle(cards, 7);
	}

	/** Moves cards to the end of the list so they land on top of their new zone. */
	function moveTo(cards: PlayingCard[], ids: string[], zone: PlayingCard['zone']) {
		const moving = new Set(ids);
		const picked = ids
			.map((id) => cards.find((card) => card.id === id))
			.filter((card): card is PlayingCard => Boolean(card))
			.map((card) => ({ ...card, zone }));
		return [...cards.filter((card) => !moving.has(card.id)), ...picked];
	}

	let dealerCards = $state<PlayingCard[]>(createDeck());
	const deckCount = $derived(dealerCards.filter((card) => card.zone === 'deck').length);
	const handCount = $derived(dealerCards.filter((card) => card.zone === 'hand').length);

	// Open with a dealt hand, after the table has measured itself.
	onMount(() => {
		const timer = window.setTimeout(() => {
			const top = dealerCards.filter((card) => card.zone === 'deck').slice(-5).reverse();
			dealerCards = moveTo(dealerCards, top.map((card) => card.id), 'hand');
		}, 400);
		return () => window.clearTimeout(timer);
	});

	// Deals from the top of the deck, never past the hand limit.
	function deal(count: number) {
		const room = HAND_LIMIT - dealerCards.filter((card) => card.zone === 'hand').length;
		const top = dealerCards
			.filter((card) => card.zone === 'deck')
			.slice(-Math.max(0, Math.min(count, room)))
			.reverse();
		if (top.length) dealerCards = moveTo(dealerCards, top.map((card) => card.id), 'hand');
	}
	function sortHand() {
		dealerCards = moveTo(
			dealerCards,
			dealerCards
				.filter((card) => card.zone === 'hand')
				.sort((a, b) => a.suit - b.suit || a.rank - b.rank)
				.map((card) => card.id),
			'hand'
		);
	}
	function shuffleHand() {
		dealerCards = moveTo(
			dealerCards,
			shuffle(
				dealerCards.filter((card) => card.zone === 'hand').map((card) => card.id),
				Date.now() % 2147483647
			),
			'hand'
		);
	}
	function collectDeck() {
		dealerCards = moveTo(
			dealerCards,
			shuffle(
				dealerCards.filter((card) => card.zone !== 'deck').map((card) => card.id),
				Date.now() % 2147483647
			),
			'deck'
		);
	}

	// ── Availability scheduler ─────────────────────────────────────────────────
	let week = $state<WeekAvailability>(defaultWeek());

	// ── Flight seat map ────────────────────────────────────────────────────────
	const seatLayout: SeatMapLayout = {
		columns: ['A', 'B', 'C', '', 'D', 'E', 'F'],
		sections: [
			{ from: 1, to: 2, type: 'premium', price: 89 },
			{ from: 3, to: 4, type: 'extra-legroom', price: 39 },
			{ from: 5, to: 12, type: 'standard' }
		],
		exitRows: [4]
	};
	const seatPassengers: SeatPassenger[] = [
		{ id: 'p1', name: 'Maya Chen' },
		{ id: 'p2', name: 'Leo Park' }
	];
	const takenSeats = [
		'1A',
		'2E',
		'3C',
		'4F',
		'5A',
		'5B',
		'6E',
		'7C',
		'7D',
		'8F',
		'9B',
		'10A',
		'10E',
		'11C',
		'12D',
		'12F'
	];
	let seatSelection = $state<SeatSelection>({ p1: '3B', p2: null });

	// ── Prediction market ──────────────────────────────────────────────────────
	const marketOutcomes = [
		{ id: 'yes', label: 'Yes', price: 0.167 },
		{ id: 'no', label: 'No', price: 0.834 }
	];
	let marketOrder = $state<PredictionMarketOrderValue>({
		mode: 'buy',
		outcomeId: 'yes',
		amount: '115'
	});

	// ── Prediction market cards ────────────────────────────────────────────────
	let oddsUpdated = $state(false);
	let savedMarkets = $state<Record<string, boolean>>({});

	// ── File upload ────────────────────────────────────────────────────────────
	const initialUploadItems: FileUploadItem[] = [
		{
			id: 'brand-assets',
			name: 'brand-assets.zip',
			size: 18_400_000,
			type: 'application/zip',
			progress: 100,
			status: 'success'
		},
		{
			id: 'release-video',
			name: 'release-cut.mov',
			size: 84_200_000,
			type: 'video/quicktime',
			progress: 58,
			status: 'uploading'
		},
		{
			id: 'contracts',
			name: 'vendor-contract.pdf',
			size: 2_800_000,
			type: 'application/pdf',
			progress: 32,
			status: 'error',
			error: 'Connection lost'
		}
	];
	let uploadItems = $state<FileUploadItem[]>(initialUploadItems);
	let uploadVariant = $state<FileUploadVariant>('centered');
	const uploadTimers = new Map<string, ReturnType<typeof setInterval>>();

	function stopUpload(id: string) {
		const timer = uploadTimers.get(id);
		if (!timer) return;
		clearInterval(timer);
		uploadTimers.delete(id);
	}

	function startUpload(id: string) {
		stopUpload(id);
		const timer = setInterval(() => {
			const target = uploadItems.find((item) => item.id === id);
			if (target?.status !== 'uploading') {
				stopUpload(id);
				return;
			}
			const nextProgress = Math.min(100, (target.progress ?? 0) + 7 + Math.random() * 12);
			if (nextProgress >= 100) stopUpload(id);
			uploadItems = uploadItems.map((item) =>
				item.id === id
					? {
							...item,
							progress: nextProgress,
							status: nextProgress >= 100 ? ('success' as const) : ('uploading' as const)
						}
					: item
			);
		}, 520);
		uploadTimers.set(id, timer);
	}

	$effect(() => {
		startUpload('release-video');
		return () => {
			for (const timer of uploadTimers.values()) clearInterval(timer);
			uploadTimers.clear();
		};
	});

	const uploadVariants: { id: FileUploadVariant; label: string }[] = [
		{ id: 'centered', label: 'Centered' },
		{ id: 'default', label: 'Row' }
	];
	const readyCount = $derived(uploadItems.filter((item) => item.status === 'success').length);

	// ── Attachment upload ──────────────────────────────────────────────────────
	const initialAttachments: AttachmentUploadItem[] = [
		{
			id: 'brief',
			name: 'launch-brief.pdf',
			kind: 'file',
			size: 32_400_000,
			href: 'data:application/pdf,beUI%20launch%20brief',
			status: 'failed',
			error: 'Upload failed'
		},
		{
			id: 'flowers',
			name: 'orange-flowers.jpg',
			kind: 'image',
			size: 9_800_000,
			previewUrl:
				'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85'
		},
		{
			id: 'voice-note',
			name: 'launch-note.m4a',
			kind: 'audio',
			currentTime: 12,
			duration: 48
		}
	];
	let attachments = $state<AttachmentUploadItem[]>(initialAttachments);
	let playingAttachmentId = $state<string | undefined>(undefined);
	const retryTimers: ReturnType<typeof setTimeout>[] = [];

	$effect(() => {
		return () => {
			for (const timer of retryTimers) clearTimeout(timer);
		};
	});

	$effect(() => {
		if (!playingAttachmentId) return;
		const timer = window.setInterval(() => {
			attachments = attachments.map((item) => {
				if (item.id !== playingAttachmentId || !item.duration) return item;
				const nextTime = Math.min(item.duration, (item.currentTime ?? 0) + 1);
				return { ...item, currentTime: nextTime };
			});
		}, 1000);
		return () => window.clearInterval(timer);
	});

	$effect(() => {
		if (!playingAttachmentId) return;
		const playingItem = attachments.find((item) => item.id === playingAttachmentId);
		if (playingItem?.duration && (playingItem.currentTime ?? 0) >= playingItem.duration) {
			playingAttachmentId = undefined;
		}
	});
</script>

{#snippet cardFace(card: PlayingCard)}
	{@const suit = SUITS[card.suit]}
	{@const rank = RANKS[card.rank]}
	<span
		class={`flex size-full flex-col justify-between rounded-xl border border-black/10 bg-white p-2 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)] ${suit.red ? 'text-rose-500' : 'text-neutral-900'}`}
	>
		<span class="flex flex-col items-start text-sm leading-none font-semibold">
			{rank}
			<span class="text-xs">{suit.symbol}</span>
		</span>
		<span class="self-center text-3xl leading-none">{suit.symbol}</span>
		<span class="flex rotate-180 flex-col items-start text-sm leading-none font-semibold">
			{rank}
			<span class="text-xs">{suit.symbol}</span>
		</span>
	</span>
{/snippet}

{#snippet cardBack()}
	<span
		class="block size-full rounded-xl border border-white/20 bg-neutral-800 p-1.5 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)]"
	>
		<span
			class="block size-full rounded-lg border border-white/25 bg-[repeating-linear-gradient(45deg,rgb(255_255_255/0.12)_0_5px,transparent_5px_10px)]"
		></span>
	</span>
{/snippet}

{#snippet bosImg()}
	<img
		src="https://a.espncdn.com/i/teamlogos/nba/500/bos.png"
		alt=""
		width={48}
		height={48}
		class="size-full object-contain p-1"
	/>
{/snippet}
{#snippet lalImg()}
	<img
		src="https://a.espncdn.com/i/teamlogos/nba/500/lal.png"
		alt=""
		width={48}
		height={48}
		class="size-full object-contain p-1"
	/>
{/snippet}
{#snippet tbImg()}
	<img
		src="https://a.espncdn.com/i/teamlogos/mlb/500/tb.png"
		alt=""
		width={48}
		height={48}
		class="size-full object-contain p-1"
	/>
{/snippet}
{#snippet atlImg()}
	<img
		src="https://a.espncdn.com/i/teamlogos/mlb/500/atl.png"
		alt=""
		width={48}
		height={48}
		class="size-full object-contain p-1"
	/>
{/snippet}
{#snippet sealImg()}
	<img
		src="https://upload.wikimedia.org/wikipedia/commons/7/73/Seal_of_the_United_States_Federal_Reserve_Board.svg"
		alt=""
		width={48}
		height={48}
		class="size-full bg-white object-contain p-1"
	/>
{/snippet}

<svelte:head><title>Blocks D — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Blocks D</h1>
<p class="mt-2 text-sm text-neutral-500">
	Card dealer, bloom menu, knockout bracket and wheel, availability scheduler, flight seat map,
	prediction markets and file uploads.
</p>

<SoundProvider>
	<div class="mt-10 flex max-w-5xl flex-col gap-14">
		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Card dealer — click a hand card to play it</h2>
			<div class="flex w-full max-w-xl flex-col gap-4">
				<CardDealer
					cards={dealerCards}
					renderFace={cardFace}
					renderBack={cardBack}
					onCardSelect={(id) => (dealerCards = moveTo(dealerCards, [id], 'pile'))}
					aria-label="Card table. Select a card in your hand to play it."
				/>
				<div class="flex flex-wrap items-center justify-center gap-2">
					<button
						type="button"
						onclick={() => deal(1)}
						disabled={!deckCount || handCount >= HAND_LIMIT}
						class="h-8 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
					>
						Deal
					</button>
					<button
						type="button"
						onclick={() => deal(3)}
						disabled={!deckCount || handCount >= HAND_LIMIT}
						class="h-8 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
					>
						Deal 3
					</button>
					<button
						type="button"
						onclick={sortHand}
						disabled={handCount < 2}
						class="h-8 rounded-full border border-border px-3 text-xs font-medium disabled:opacity-50"
					>
						Sort
					</button>
					<button
						type="button"
						onclick={shuffleHand}
						disabled={handCount < 2}
						class="h-8 rounded-full border border-border px-3 text-xs font-medium disabled:opacity-50"
					>
						Shuffle
					</button>
					<button
						type="button"
						onclick={collectDeck}
						disabled={deckCount === dealerCards.length}
						class="h-8 rounded-full border border-border px-3 text-xs font-medium disabled:opacity-50"
					>
						Collect
					</button>
				</div>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Bloom menu</h2>
			<div class="flex min-h-[420px] w-full items-start justify-center pt-24">
				<BloomMenu />
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Knockout bracket</h2>
			<div class="w-full py-8">
				<KnockoutBracket rounds={BRACKET_ROUNDS} thirdPlace={THIRD_PLACE} />
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Knockout wheel</h2>
			<div class="w-full py-8">
				<KnockoutWheel rounds={WHEEL_ROUNDS} />
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Availability scheduler</h2>
			<div class="flex w-full justify-center">
				<AvailabilityScheduler bind:value={week} />
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Flight seat map — sound on</h2>
			<div class="w-full max-w-4xl">
				<FlightSeatMap
					layout={seatLayout}
					passengers={seatPassengers}
					taken={takenSeats}
					bind:value={seatSelection}
					sound
				/>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Prediction market</h2>
			<div class="flex w-full items-center justify-center">
				<PredictionMarket
					outcomes={marketOutcomes}
					bind:value={marketOrder}
					balance={500}
					positions={{ yes: 125, no: 48 }}
					quickAmounts={[1, 5, 10, 100]}
				/>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Prediction market cards</h2>
			<div class="@container w-full max-w-3xl space-y-5">
				<div class="flex items-center justify-between gap-3">
					<div>
						<p class="text-sm font-medium">On the radar</p>
						<p class="mt-1 text-xs text-muted-foreground">Demo markets · simulated prices</p>
					</div>
					<button
						type="button"
						onclick={() => (oddsUpdated = !oddsUpdated)}
						class="h-8 shrink-0 rounded-full border border-border px-3 text-xs font-medium"
					>
						Update odds
					</button>
				</div>
				<div class="grid auto-rows-fr gap-4 @min-[640px]:grid-cols-2">
					<PredictionMarketCard
						title="Boston Celtics vs. Los Angeles Lakers"
						category="Basketball"
						status="Sunday · 7:30 PM"
						volume="$2.4M"
						volumeHistory={[12, 18, 15, 26, 20, 32, 29, 38, 34, 48, 43, 58]}
						icon={bosImg}
						bookmarked={savedMarkets.basketball ?? false}
						onBookmarkChange={(value) => (savedMarkets = { ...savedMarkets, basketball: value })}
						outcomes={[
							{
								id: 'boston',
								label: 'Celtics',
								probability: oddsUpdated ? 0.56 : 0.51,
								color: '#34d399',
								icon: bosImg
							},
							{
								id: 'lakers',
								label: 'Lakers',
								probability: oddsUpdated ? 0.44 : 0.49,
								color: '#fbbf24',
								icon: lalImg
							}
						]}
					/>
					<PredictionMarketCard
						title="Tampa Bay Rays vs. Atlanta Braves"
						category="MLB"
						status="Mid 6th"
						live
						volume="$458K"
						volumeHistory={[8, 12, 10, 19, 15, 28, 23, 34, 30, 40, 36, 45]}
						icon={tbImg}
						bookmarked={savedMarkets.baseball ?? false}
						onBookmarkChange={(value) => (savedMarkets = { ...savedMarkets, baseball: value })}
						outcomes={[
							{
								id: 'rays',
								label: 'Rays',
								probability: oddsUpdated ? 0.52 : 0.46,
								color: '#60a5fa',
								icon: tbImg
							},
							{
								id: 'braves',
								label: 'Braves',
								probability: oddsUpdated ? 0.48 : 0.54,
								color: '#fb7185',
								icon: atlImg
							}
						]}
					/>
					<PredictionMarketCard
						title="Where will interest rates land by the end of the year?"
						category="Economics"
						status="Dec 31"
						volume="$347K"
						volumeHistory={[15, 11, 17, 14, 24, 21, 30, 25, 32, 29, 39, 42]}
						icon={sealImg}
						bookmarked={savedMarkets.rates ?? false}
						onBookmarkChange={(value) => (savedMarkets = { ...savedMarkets, rates: value })}
						outcomes={[
							{
								id: 'below',
								label: 'Below 3.5%',
								probability: oddsUpdated ? 0.72 : 0.68,
								color: '#34d399'
							},
							{
								id: 'above',
								label: 'Above 4.0%',
								probability: oddsUpdated ? 0.18 : 0.23,
								color: '#60a5fa'
							}
						]}
					/>
				</div>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">File upload</h2>
			<div class="flex min-h-[30rem] w-full items-center justify-center">
				<div class="w-full max-w-md rounded-[2rem] border border-border bg-background p-3">
					<div class="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
						<div>
							<p class="text-sm font-medium text-foreground">Upload package</p>
							<p class="text-xs text-muted-foreground">
								{readyCount} of {uploadItems.length} files ready
							</p>
						</div>
						<div class="flex items-center gap-1.5">
							<div class="flex rounded-full border border-border bg-muted p-1">
								{#each uploadVariants as entry (entry.id)}
									<button
										type="button"
										onclick={() => (uploadVariant = entry.id)}
										data-selected={entry.id === uploadVariant}
										class="h-7 rounded-full px-3 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 hover:text-foreground active:scale-95 data-[selected=true]:bg-background data-[selected=true]:text-foreground"
									>
										{entry.label}
									</button>
								{/each}
							</div>
							<button
								type="button"
								onclick={() => {
									for (const item of uploadItems) stopUpload(item.id);
									uploadItems = initialUploadItems;
									startUpload('release-video');
								}}
								class="grid h-9 w-9 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground active:scale-95"
								aria-label="Reset upload queue"
							>
								<span aria-hidden="true">↺</span>
							</button>
						</div>
					</div>

					<FileUpload
						bind:value={uploadItems}
						variant={uploadVariant}
						onFilesAdded={(added) => {
							for (const item of added) startUpload(item.id);
						}}
						onRetry={(item) => startUpload(item.id)}
						onRemove={(item) => stopUpload(item.id)}
						maxFiles={5}
						title={uploadVariant === 'centered' ? 'Drop files to upload' : 'Drop release files'}
						description="PDF, images, video or zipped assets"
					/>
				</div>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Attachment upload</h2>
			<div class="w-full max-w-2xl px-3 py-6 sm:px-6">
				<AttachmentUpload
					bind:value={attachments}
					onRetry={(retryItem) => {
						attachments = attachments.map((item) =>
							item.id === retryItem.id ? { ...item, status: 'uploading', error: undefined } : item
						);
						retryTimers.push(
							window.setTimeout(() => {
								attachments = attachments.map((item) =>
									item.id === retryItem.id ? { ...item, status: 'complete' } : item
								);
							}, 900),
							window.setTimeout(() => {
								attachments = attachments.map((item) =>
									item.id === retryItem.id ? { ...item, status: 'idle' } : item
								);
							}, 1900)
						);
					}}
					playingId={playingAttachmentId}
					onAudioToggle={(item) => {
						playingAttachmentId = playingAttachmentId === item.id ? undefined : item.id;
					}}
					attachmentsLabel="Attachments:"
				/>
			</div>
		</section>
	</div>
</SoundProvider>
