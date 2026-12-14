<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const cardDealerMessages = {
		label: 'Card table'
	};

	export type CardDealerMessages = typeof cardDealerMessages;

	/** Where a card sits on the table. */
	export type CardDealerZone = 'deck' | 'hand' | 'pile';

	export interface CardDealerCard {
		/** Unique key for the card. */
		id: string;
		/** Which zone of the table the card is in. */
		zone: CardDealerZone;
		/** Accessible name for a card in the hand. */
		label: string;
	}

	export interface CardDealerProps<T extends CardDealerCard> {
		/** Every card on the table. Order within each zone is the stacking and fan order. */
		cards: T[];
		/** The card's face, receiving the card. */
		renderFace: Snippet<[T]>;
		/** The card's back, shown while it sits in the deck. Defaults to a striped back. */
		renderBack?: Snippet<[T]>;
		/** Makes hand cards buttons. Called with the card's id. */
		onCardSelect?: (id: string) => void;
		/** Card size in px. Default 84 by 120. */
		cardWidth?: number;
		/** Card height in px, paired with `cardWidth`. Default: 120 */
		cardHeight?: number;
		/** Most horizontal space between neighbouring hand cards, in px. Default 46. */
		spread?: number;
		/** Rotation between neighbouring hand cards, in degrees. Default 5. */
		angle?: number;
		/** Accessible name for the table. Default "Card table". */
		'aria-label'?: string;
		/** Override any built-in string. */
		labels?: Partial<CardDealerMessages>;
		/** Classes merged onto the table element. */
		class?: string;
	}

	// A card crossing the table arcs high and lands with a small settle; a card
	// changing slots inside the hand only hops. React drove these with
	// visualDuration springs (0.55s/0.18 bounce and 0.4s/0.2); the stiffness
	// and damping pairs here are the same physics for `svelte/motion` Springs.
	const FLIGHT_OPTS = { stiffness: 130, damping: 11 };
	const HOP_OPTS = { stiffness: 247, damping: 14 };
	// Cards in a multi-card move leave one after another, not as a single slab.
	// A big move shares a fixed window, so dealing the whole deck still flows.
	const STAGGER_MS = 45;
	const MAX_STAGGER_WINDOW_MS = 600;
	const EDGE = 16;
	const HOVER_LIFT = 18;
	const HOVER_PUSH = 14;
	// The fan's outermost tilt and drop, whatever the hand size. Small hands sit
	// well inside both; a whole deck spread into the hand becomes one shallow
	// ribbon instead of cards tipping past vertical.
	const MAX_FAN_ANGLE = 40;
	const MAX_FAN_DROP = 26;
	const FAN_DROP = 2.2;

	type Pose = { x: number; y: number; rotate: number; faceDown: boolean; z: number };

	/** Stable per-card tilt for the pile, so a card keeps its angle once it lands. */
	function pileTilt(id: string) {
		let hash = 0;
		for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
		return ((Math.abs(hash) % 17) - 8) * 1.1;
	}
</script>

<script lang="ts" generics="T extends CardDealerCard">
	import { Spring } from 'svelte/motion';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	type CardMotion = {
		x: Spring<number>;
		y: Spring<number>;
		rotate: Spring<number>;
		flip: Spring<number>;
	};

	let {
		cards,
		renderFace,
		renderBack,
		onCardSelect,
		cardWidth = 84,
		cardHeight = 120,
		spread = 46,
		angle = 5,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: CardDealerProps<T> = $props();

	const t = useMessages('cardDealer', cardDealerMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();

	let stageEl = $state<HTMLElement | null>(null);
	let size = $state<{ width: number; height: number } | null>(null);
	let hovered = $state<string | null>(null);
	// Where each card was last rendered, read when poses settle to tell a
	// flight from a hop from a card that stayed put. Written after every pass.
	const previous = new Map<string, { zone: CardDealerZone; slot: number }>();
	let resized = false;

	const motions = new Map<string, CardMotion>();
	function motionFor(card: T, pose: Pose): CardMotion {
		let motion = motions.get(card.id);
		if (!motion) {
			motion = {
				x: new Spring(pose.x, FLIGHT_OPTS),
				y: new Spring(pose.y, FLIGHT_OPTS),
				rotate: new Spring(pose.rotate, FLIGHT_OPTS),
				flip: new Spring(pose.faceDown ? 180 : 0, FLIGHT_OPTS)
			};
			motions.set(card.id, motion);
		}
		return motion;
	}

	const deck = $derived(cards.filter((card) => card.zone === 'deck'));
	const hand = $derived(cards.filter((card) => card.zone === 'hand'));
	const pile = $derived(cards.filter((card) => card.zone === 'pile'));

	function poseFor(card: T, slot: number): Pose {
		const width = size?.width ?? 0;
		const height = size?.height ?? 0;
		if (card.zone === 'deck') {
			// A thin visible edge for the first few cards, then the stack stops growing.
			const depth = Math.min(slot, 6) * 0.6;
			return { x: EDGE - depth, y: EDGE - depth, rotate: 0, faceDown: true, z: slot };
		}
		if (card.zone === 'pile') {
			return {
				x: width - cardWidth - EDGE,
				y: EDGE,
				rotate: pileTilt(card.id),
				faceDown: false,
				z: 400 + slot
			};
		}
		const count = hand.length;
		const offset = slot - (count - 1) / 2;
		const edge = Math.max((count - 1) / 2, 1);
		const reach = offset / edge;
		const tilt = Math.min(angle * edge, MAX_FAN_ANGLE);
		const drop = Math.min(FAN_DROP * edge * edge, MAX_FAN_DROP);
		const room = width - cardWidth - EDGE * 2;
		const step = count > 1 ? Math.min(spread, room / (count - 1)) : 0;
		const hoveredSlot = hovered ? hand.findIndex((item) => item.id === hovered) : -1;
		const push =
			hoveredSlot < 0 || slot === hoveredSlot
				? 0
				: Math.sign(slot - hoveredSlot) * HOVER_PUSH;
		return {
			x: width / 2 - cardWidth / 2 + offset * step + push,
			// Outer cards sit lower so the fan reads as held, not laid flat.
			y:
				height -
				cardHeight -
				EDGE +
				reach * reach * drop -
				(slot === hoveredSlot ? HOVER_LIFT : 0),
			rotate: reach * tilt,
			faceDown: false,
			z: slot === hoveredSlot ? 300 : 100 + slot
		};
	}

	$effect(() => {
		const stage = stageEl;
		if (!stage) return;
		const measure = () => {
			const width = stage.clientWidth;
			const height = stage.clientHeight;
			if (size && size.width === width && size.height === height) return;
			resized = true;
			size = { width, height };
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(stage);
		return () => observer.disconnect();
	});

	// Moving cards leave in stacking order, so a deal or a collect fans out.
	$effect(() => {
		// Tracked inputs: the table size, the hover lift and the card lists.
		void size;
		void hovered;
		void cards;
		const wasResized = resized;
		resized = false;
		if (!size) return;
		const movers = cards.filter((card) => {
			const was = previous.get(card.id);
			return was !== undefined && was.zone !== card.zone;
		}).length;
		const staggerMs =
			movers > 1 ? Math.min(STAGGER_MS, MAX_STAGGER_WINDOW_MS / (movers - 1)) : 0;
		let moving = 0;
		const timers: ReturnType<typeof setTimeout>[] = [];
		for (const list of [deck, hand, pile]) {
			list.forEach((card, slot) => {
				const pose = poseFor(card, slot);
				const motion = motionFor(card, pose);
				const was = previous.get(card.id);
				const flight = was !== undefined && was.zone !== card.zone;
				const instant = reduce.current || wasResized || !was;
				const opts = flight ? FLIGHT_OPTS : HOP_OPTS;
				motion.x.stiffness = opts.stiffness;
				motion.x.damping = opts.damping;
				motion.rotate.stiffness = opts.stiffness;
				motion.rotate.damping = opts.damping;
				motion.flip.stiffness = FLIGHT_OPTS.stiffness;
				motion.flip.damping = FLIGHT_OPTS.damping;
				// A flight bends above the straight line: the vertical axis
				// settles slower than the horizontal, so the card travels
				// across near the top of the arc and drops in (React's
				// `arc()` path, approximated per axis).
				if (flight && !instant) {
					motion.y.stiffness = opts.stiffness * 0.5;
					motion.y.damping = opts.damping * 0.7;
				} else {
					motion.y.stiffness = opts.stiffness;
					motion.y.damping = opts.damping;
				}
				const flipTarget = pose.faceDown ? 180 : 0;
				if (instant) {
					void motion.x.set(pose.x, { instant: true });
					void motion.y.set(pose.y, { instant: true });
					void motion.rotate.set(pose.rotate, { instant: true });
					void motion.flip.set(flipTarget, { instant: true });
					return;
				}
				// The faces flip in flight, immediately; only the travel staggers.
				motion.flip.target = flipTarget;
				if (flight) {
					const delay = moving * staggerMs;
					moving += 1;
					if (delay > 0) {
						timers.push(
							setTimeout(() => {
								motion.x.target = pose.x;
								motion.y.target = pose.y;
								motion.rotate.target = pose.rotate;
							}, delay)
						);
					} else {
						motion.x.target = pose.x;
						motion.y.target = pose.y;
						motion.rotate.target = pose.rotate;
					}
				} else {
					motion.x.target = pose.x;
					motion.y.target = pose.y;
					motion.rotate.target = pose.rotate;
				}
			});
		}
		// Record where every card now sits, after flights and hops have been
		// told apart above, so the next pass compares against this layout.
		previous.clear();
		for (const list of [deck, hand, pile]) {
			list.forEach((card, slot) => {
				previous.set(card.id, { zone: card.zone, slot });
			});
		}
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});
</script>

<section
	bind:this={stageEl}
	aria-label={ariaLabel ?? t('label')}
	class={cn('relative isolate h-80 w-full touch-manipulation select-none', className)}
>
	<!-- One flat list, zone by zone with the hand in fan order, so Tab follows
	     the hand and a card changing zones keeps its element and flies. -->
	{#if size}
		{#each [deck, hand, pile] as zoneCards, zoneIndex (zoneIndex)}
			{#each zoneCards as card, slot (card.id)}
				{@const pose = poseFor(card, slot)}
				{@const motion = motionFor(card, pose)}
				{@const interactive = card.zone === 'hand' && onCardSelect !== undefined}
				<div
					class="absolute top-0 left-0"
					style="width: {cardWidth}px; height: {cardHeight}px; z-index: {pose.z}; transform: translate({motion.x.current}px, {motion.y.current}px) rotate({motion.rotate.current}deg);"
				>
					<div class="size-full [perspective:800px]">
						<span
							aria-hidden="true"
							class="relative block size-full [transform-style:preserve-3d]"
							style="transform: rotateY({motion.flip.current}deg);"
						>
							<span
								class="absolute inset-0 overflow-hidden rounded-xl [backface-visibility:hidden]"
							>
								{@render renderFace(card)}
							</span>
							<span
								class="absolute inset-0 overflow-hidden rounded-xl [backface-visibility:hidden] [transform:rotateY(180deg)]"
							>
								{#if renderBack}
									{@render renderBack(card)}
								{:else}
									<span
										class="block size-full rounded-xl border border-border bg-[repeating-linear-gradient(45deg,var(--muted)_0_6px,var(--background)_6px_12px)]"
									></span>
								{/if}
							</span>
						</span>
					</div>
					{#if interactive}
						<button
							type="button"
							aria-label={card.label}
							onclick={() => onCardSelect?.(card.id)}
							onpointerenter={(event) => {
								if (canHover.current && event.pointerType === 'mouse') hovered = card.id;
							}}
							onpointerleave={() => {
								if (hovered === card.id) hovered = null;
							}}
							onfocus={() => (hovered = card.id)}
							onblur={() => {
								if (hovered === card.id) hovered = null;
							}}
							class="absolute inset-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
						></button>
					{/if}
				</div>
			{/each}
		{/each}
	{/if}
</section>
