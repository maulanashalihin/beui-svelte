<script lang="ts">
	const SLUGS = new Set(['swap','wallet-card','signup-form','feedback-widget','glitch','spotlight','stacked','terminal','not-found','card-dealer','bloom-menu','knockout-bracket','knockout-wheel','availability-scheduler','flight-seat-map','prediction-market','prediction-market-card','file-upload','attachment-upload']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => { matched = SLUGS.has(slug); });

	import MultiChainSwap from '$lib/components/motion/swap/swap.svelte';
	import WalletCard from '$lib/components/motion/wallet-card/wallet-card.svelte';
	import SignUpForm from '$lib/components/motion/signup-form.svelte';
	import FeedbackWidget from '$lib/components/motion/feedback-widget.svelte';
	import NotFoundGlitch from '$lib/components/motion/not-found/glitch.svelte';
	import NotFoundSpotlight from '$lib/components/motion/not-found/spotlight.svelte';
	import NotFoundStacked from '$lib/components/motion/not-found/stacked.svelte';
	import NotFoundTerminal from '$lib/components/motion/not-found/terminal.svelte';
	import NotFoundStage from '$lib/components/motion/not-found/stage.svelte';
	import NotFoundActions from '$lib/components/motion/not-found/actions.svelte';
	import {
		NOT_FOUND_DEFAULTS,
		notFoundMessages
	} from '$lib/components/motion/not-found/shared';
	import CardDealer, { type CardDealerCard } from '$lib/components/motion/card-dealer.svelte';
	import BloomMenu from '$lib/components/motion/bloom-menu.svelte';
	import KnockoutBracket, {
		ROUNDS as BRACKET_ROUNDS,
		THIRD_PLACE
	} from '$lib/components/motion/knockout-bracket.svelte';
	import KnockoutWheel, {
		ROUNDS as WHEEL_ROUNDS
	} from '$lib/components/motion/knockout-wheel.svelte';
	import AvailabilityScheduler, {
		defaultWeek,
		type WeekAvailability
	} from '$lib/components/motion/availability-scheduler.svelte';
	import FlightSeatMap, {
		type SeatMapLayout,
		type SeatPassenger,
		type SeatSelection
	} from '$lib/components/motion/flight-seat-map.svelte';
	import PredictionMarket, {
		type PredictionMarketOrderValue
	} from '$lib/components/motion/prediction-market.svelte';
	import PredictionMarketCard from '$lib/components/motion/prediction-market-card.svelte';
	import FileUpload, { type FileUploadItem } from '$lib/components/motion/file-upload.svelte';
	import AttachmentUpload, {
		type AttachmentUploadItem
	} from '$lib/components/motion/attachment-upload.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	// ── Wallet card ──────────────────────────────────────────────────────────────
	const ACCOUNTS = [
		{ id: 'main', name: 'Main Wallet', address: '0x8f3Cb1a29e4D7c6F1B2a3E9d0C4b5A6f7D8e9C0b' },
		{ id: 'trading', name: 'Trading', address: '0x1a2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e8F9a0B' },
		{ id: 'cold', name: 'Cold Storage', address: '0x9F8e7D6c5B4a3E2d1C0b9A8f7E6d5C4b3A2e1F0d' }
	];
	const RECENT_SEARCHES = ['vitalik.eth', '0xA0b8…6EB4', 'Uniswap', 'Send to Trading'];
	let balance = $state(12480.32);

	// ── Sign-up form ─────────────────────────────────────────────────────────────
	let formError = $state<string | undefined>(undefined);

	// ── Feedback widget ──────────────────────────────────────────────────────────
	let attempts = 0;
	async function submitFeedback() {
		await new Promise((resolve) => setTimeout(resolve, 900));
		attempts += 1;
		if (attempts === 1) {
			throw new Error('Preview submission failed');
		}
	}

	// ── Card dealer ──────────────────────────────────────────────────────────────
	const SUITS = [
		{ key: 'spades', symbol: '♠', red: false },
		{ key: 'hearts', symbol: '♥', red: true },
		{ key: 'clubs', symbol: '♣', red: false },
		{ key: 'diamonds', symbol: '♦', red: true }
	] as const;
	const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

	type PlayingCard = CardDealerCard & { rank: number; suit: number };

	/** Moves cards to the end of the list so they land on top of their new zone. */
	function moveTo(cards: PlayingCard[], ids: string[], zone: PlayingCard['zone']) {
		const moving = new Set(ids);
		const picked = ids
			.map((id) => cards.find((card) => card.id === id))
			.filter((card): card is PlayingCard => Boolean(card))
			.map((card) => ({ ...card, zone }));
		return [...cards.filter((card) => !moving.has(card.id)), ...picked];
	}

	let dealerCards = $state<PlayingCard[]>([
		{ id: 'A-spades', zone: 'deck', label: 'Ace of spades', rank: 0, suit: 0 },
		{ id: 'K-hearts', zone: 'deck', label: 'King of hearts', rank: 12, suit: 1 },
		{ id: 'Q-clubs', zone: 'deck', label: 'Queen of clubs', rank: 11, suit: 2 },
		{ id: 'J-spades', zone: 'hand', label: 'Jack of spades', rank: 10, suit: 0 },
		{ id: '10-diamonds', zone: 'hand', label: '10 of diamonds', rank: 9, suit: 3 },
		{ id: '5-hearts', zone: 'hand', label: '5 of hearts', rank: 4, suit: 1 },
		{ id: '2-clubs', zone: 'pile', label: '2 of clubs', rank: 1, suit: 2 }
	]);

	// ── Availability scheduler ───────────────────────────────────────────────────
	let week = $state<WeekAvailability>(defaultWeek());

	// ── Flight seat map ──────────────────────────────────────────────────────────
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

	// ── Prediction market ────────────────────────────────────────────────────────
	const marketOutcomes = [
		{ id: 'yes', label: 'Yes', price: 0.167 },
		{ id: 'no', label: 'No', price: 0.834 }
	];
	let marketOrder = $state<PredictionMarketOrderValue>({
		mode: 'buy',
		outcomeId: 'yes',
		amount: '115'
	});

	// ── Prediction market card ───────────────────────────────────────────────────
	let cardBookmarked = $state(false);

	// ── File upload ──────────────────────────────────────────────────────────────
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

	// ── Attachment upload ────────────────────────────────────────────────────────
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

<SoundProvider>
	{#if slug === 'swap'}
		<div class="flex w-full items-center justify-center">
			<MultiChainSwap />
		</div>
	{:else if slug === 'wallet-card'}
		<div class="flex w-full flex-col items-center gap-4 p-6">
			<WalletCard
				accounts={ACCOUNTS}
				{balance}
				defaultChange={124.5}
				searchRecent={RECENT_SEARCHES}
				hasNotifications
			/>
		</div>
	{:else if slug === 'signup-form'}
		<div class="flex w-full justify-center py-4">
			<SignUpForm
				description="Sign up with taken@example.com to see the failure state."
				errorMessage={formError}
				onSubmit={async (values) => {
					formError = undefined;
					await new Promise((resolve) => setTimeout(resolve, 1200));
					if (values.email.toLowerCase().startsWith('taken@')) {
						formError = 'That email is already registered.';
						throw new Error('Email already registered');
					}
				}}
			>
				{#snippet footer()}
					Already have an account?
					<button
						type="button"
						class="font-medium text-foreground underline underline-offset-4"
					>
						Sign in
					</button>
				{/snippet}
			</SignUpForm>
		</div>
	{:else if slug === 'feedback-widget'}
		<div
			class="relative h-80 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background"
		>
			<div class="border-b border-border px-5 py-3">
				<div class="h-2.5 w-24 rounded-full bg-muted-foreground/20"></div>
			</div>
			<div class="flex flex-col gap-3 p-5">
				<div class="h-2.5 w-3/4 rounded-full bg-muted-foreground/15"></div>
				<div class="h-2.5 w-1/2 rounded-full bg-muted-foreground/15"></div>
				<div class="h-24 w-full rounded-2xl bg-muted-foreground/[0.06]"></div>
				<div class="h-2.5 w-2/3 rounded-full bg-muted-foreground/15"></div>
			</div>

			<FeedbackWidget onSubmit={submitFeedback} />
		</div>
	{:else if slug === 'glitch'}
		<div class="w-full">
			<NotFoundGlitch />
		</div>
	{:else if slug === 'spotlight'}
		<div class="w-full">
			<NotFoundSpotlight />
		</div>
	{:else if slug === 'stacked'}
		<div class="w-full">
			<NotFoundStacked />
		</div>
	{:else if slug === 'terminal'}
		<div class="w-full">
			<NotFoundTerminal />
		</div>
	{:else if slug === 'not-found'}
		<div class="w-full">
			<NotFoundStage>
				<h1
					class="text-[clamp(5rem,18vw,11rem)] leading-none font-semibold tracking-tighter text-foreground select-none"
				>
					{NOT_FOUND_DEFAULTS.code}
				</h1>
				<div class="flex flex-col items-center gap-2">
					<p class="text-lg font-medium text-foreground">{notFoundMessages.title}</p>
					<p class="max-w-sm text-sm text-muted-foreground">{notFoundMessages.description}</p>
				</div>
				<NotFoundActions />
			</NotFoundStage>
		</div>
	{:else if slug === 'card-dealer'}
		<div class="flex w-full max-w-xl flex-col gap-4">
			<CardDealer
				cards={dealerCards}
				renderFace={cardFace}
				renderBack={cardBack}
				onCardSelect={(id) => (dealerCards = moveTo(dealerCards, [id], 'pile'))}
				aria-label="Card table. Select a card in your hand to play it."
			/>
		</div>
	{:else if slug === 'bloom-menu'}
		<div class="flex min-h-[420px] w-full items-start justify-center pt-24">
			<BloomMenu />
		</div>
	{:else if slug === 'knockout-bracket'}
		<div class="w-full py-8">
			<KnockoutBracket rounds={BRACKET_ROUNDS} thirdPlace={THIRD_PLACE} />
		</div>
	{:else if slug === 'knockout-wheel'}
		<div class="w-full py-8">
			<KnockoutWheel rounds={WHEEL_ROUNDS} />
		</div>
	{:else if slug === 'availability-scheduler'}
		<div class="flex w-full justify-center">
			<AvailabilityScheduler bind:value={week} />
		</div>
	{:else if slug === 'flight-seat-map'}
		<div class="w-full max-w-4xl">
			<FlightSeatMap
				layout={seatLayout}
				passengers={seatPassengers}
				taken={takenSeats}
				bind:value={seatSelection}
				sound
			/>
		</div>
	{:else if slug === 'prediction-market'}
		<div class="flex w-full items-center justify-center">
			<PredictionMarket
				outcomes={marketOutcomes}
				bind:value={marketOrder}
				balance={500}
				positions={{ yes: 125, no: 48 }}
				quickAmounts={[1, 5, 10, 100]}
			/>
		</div>
	{:else if slug === 'prediction-market-card'}
		<div class="w-full max-w-md">
			<PredictionMarketCard
				title="Boston Celtics vs. Los Angeles Lakers"
				category="Basketball"
				status="Sunday · 7:30 PM"
				volume="$2.4M"
				volumeHistory={[12, 18, 15, 26, 20, 32, 29, 38, 34, 48, 43, 58]}
				icon={bosImg}
				bookmarked={cardBookmarked}
				onBookmarkChange={(value) => (cardBookmarked = value)}
				outcomes={[
					{
						id: 'boston',
						label: 'Celtics',
						probability: 0.51,
						color: '#34d399',
						icon: bosImg
					},
					{
						id: 'lakers',
						label: 'Lakers',
						probability: 0.49,
						color: '#fbbf24',
						icon: lalImg
					}
				]}
			/>
		</div>
	{:else if slug === 'file-upload'}
		<div class="flex w-full items-center justify-center">
			<div class="w-full max-w-md rounded-[2rem] border border-border bg-background p-3">
				<FileUpload
					bind:value={uploadItems}
					variant="centered"
					onFilesAdded={(added) => {
						for (const item of added) startUpload(item.id);
					}}
					onRetry={(item) => startUpload(item.id)}
					onRemove={(item) => stopUpload(item.id)}
					maxFiles={5}
					title="Drop files to upload"
					description="PDF, images, video or zipped assets"
				/>
			</div>
		</div>
	{:else if slug === 'attachment-upload'}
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
	{/if}
</SoundProvider>
