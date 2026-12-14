<script lang="ts" module>
	import { cubicBezier } from '../../easing';
	import { floor2, heat, type GameHistoryEntry } from './casino/game-parts.svelte';

	export { formatMultiplier } from './casino/game-parts.svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const slideGameMessages = {
		label: 'Slide',
		betAmount: 'Bet amount',
		halveBet: 'Halve bet',
		doubleBet: 'Double bet',
		target: 'Target',
		winChance: 'Win chance',
		profitOnWin: 'Profit on win',
		slide: 'Slide',
		starting: 'Starting…',
		sliding: 'Sliding…',
		enterBet: 'Enter a bet',
		slideAgain: 'Slide again',
		recentSlides: 'Recent slides',
		recentEmpty: 'Recent rounds show here',
		sound: 'Sound',
		stateStarting: 'Starting',
		stateSliding: 'Sliding · needs {target}',
		stateWon: 'Won · beat {target}',
		stateMissed: 'Missed · needed {target}',
		stateIdle: '{chance} chance of {target} · marked cards win',
		announceSliding: 'Sliding. Target {target}.',
		announceFailed: "Couldn't start the round. Try again.",
		announceWin: 'Landed on {result}. Win, target {target}.',
		announceLoss: 'Landed on {result}. Loss, target {target}.'
	};

	export type SlideGameMessages = typeof slideGameMessages;

	export interface SlideGameProps {
		/** Target multiplier (controlled via `bind:target`). A result at or above it wins. Applies from the next round. Values below 1.01× play as 1.01×. */
		target?: number;
		/** Initial target when uncontrolled. Default 2. */
		defaultTarget?: number;
		/** Called when the Target menu changes between rounds. */
		onTargetChange?: (target: number) => void;
		/** Targets offered in the menu. Default 1.5×, 2×, 3×, 5×, 10×, 25×, 100×. Values below 1.01× are left out. */
		targets?: number[];
		/** Bet amount (controlled via `bind:bet`), used for the profit readout and passed to `onResult`. */
		bet?: number;
		/** Initial bet when uncontrolled. Default 1. */
		defaultBet?: number;
		/** Called when the bet changes. */
		onBetChange?: (bet: number) => void;
		/** Currency symbol shown before the bet and the profit. Default "$". */
		currency?: string;
		/** Formats the profit. Default the currency symbol and two decimals ($1.50). */
		formatAmount?: (amount: number) => string;
		/**
		 * Decides each round's result, called once when the round starts. Return a
		 * number, or a Promise for one (a server round, a provably fair hash): the
		 * button shows Starting… until it settles, and a rejection cancels the
		 * round. Values below 1 or not finite play as 1. Default `slideResult()`.
		 * The win chance shown assumes its 1% edge.
		 */
		getResult?: () => number | Promise<number>;
		/**
		 * Called when the reel stops, with the result, the round's target and its bet. The round wins when result >= target.
		 * Not called for a round still sliding when the game unmounts; settle those from your own record of `getResult`.
		 */
		onResult?: (result: number, target: number, bet: number) => void;
		/** Slide length in seconds. Default 4. */
		duration?: number;
		/** Play synthesized sounds (controlled via `bind:sound`): a tick per card into the center and a chime on a win. */
		sound?: boolean;
		/** Initial sound state when uncontrolled. Default false. */
		defaultSound?: boolean;
		/** Called when the sound button is toggled. */
		onSoundChange?: (sound: boolean) => void;
		/** Accessible name for the game. Default "Slide". */
		'aria-label'?: string;
		/** Overrides for the built-in text, e.g. for another language. */
		labels?: Partial<SlideGameMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	/**
	 * A result from one uniform draw in [0, 1): the reel reaches `m` or more with
	 * probability (1 − houseEdge) / m, floored to two decimals and capped at
	 * 1,000,000×. Pass your own `random` for a seeded or provably fair round.
	 */
	export function slideResult(random: () => number = Math.random, houseEdge = 0.01) {
		const edge = Math.min(Math.max(houseEdge, 0), 1);
		return Math.min(1_000_000, Math.max(1, Math.floor((100 * (1 - edge)) / (1 - random())) / 100));
	}

	const TARGETS = [1.5, 2, 3, 5, 10, 25, 100];
	// Results never land below 1×, so a lower target would always win and pay nothing.
	const MIN_TARGET = 1.01;
	// The ½ and 2× buttons stop here, so the field never fills with exponent notation.
	const MAX_BET = 1_000_000_000;
	const HISTORY = 12;
	// Round numbers, unique on the page.
	let roundCounter = 0;

	type Phase = 'idle' | 'starting' | 'sliding' | 'settled';
	type Round = { id: number; result: number; target: number; bet: number };

	// Grouped, two decimals, never exponent notation: $1,234,567.50.
	const AMOUNT = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

	const settleValue = (value: number) => (Number.isFinite(value) ? Math.max(1, floor2(value)) : 1);
	const parseBet = (text: string) => {
		const value = Number.parseFloat(text);
		return Number.isFinite(value) && value > 0 ? value : 0;
	};

	const CARD_WIDTH = 80;
	const CARD_HEIGHT = 108;
	const GAP = 10;
	const PITCH = CARD_WIDTH + GAP;
	// Cover-flow geometry, by distance from the center in cards: the center card
	// sits 12% larger and flat, neighbours turn up to 50° toward it and fade.
	const CENTER_SCALE = 1.12;
	const SCALE_STEP = 0.1;
	const MIN_SCALE = 0.8;
	const TURN_STEP = 30;
	const MAX_TURN = 50;
	const FADE_STEP = 0.16;
	const MIN_FADE = 0.3;
	// Cards kept on each side of the center when a new round starts, so the strip
	// on screen never changes; wide enough for any card width.
	const CONTEXT = 6;
	// Filler cards that race past before the result, and after it.
	const SPIN_TILES = 48;
	const TAIL = 6;
	// The slide runs out anywhere inside the result card, not dead center, so the
	// last cards creep past the tabs and the stop reads as physical. Then the
	// card clicks into the center on a short spring, like a detent.
	const LANDING_SPREAD = 0.7;
	// Spring constants for the detent click (stiffness/damping, unit mass), tuned
	// to the React spring's 0.35s settle with a 0.2 bounce.
	const DETENT_STIFFNESS = 220;
	const DETENT_DAMPING = 15;
	// A game reveal, not UI chrome: it starts at full speed and spends most of its
	// time creeping through the last few cards, where the suspense is. The 300ms
	// UI budget does not apply to it.
	const SLIDE_EASE = [0.12, 0.7, 0.16, 1] as const;
	const slideEaseFn = cubicBezier(...SLIDE_EASE);
	// Edge tabs: a notch hanging from the stage's top and bottom edges at the
	// center, a 4px cap with a rounded point. They sit clear of the cards and
	// only change colour with the round.
	const TAB_HEIGHT = 15;
	const TAB_CLEARANCE = 12;

	type Tile = { id: string; multiplier: number };
	type ReelState = {
		tiles: Tile[];
		landed: number;
		round: Round | null;
		from: number;
		/** Where the slide runs out, inside the result card. */
		to: number;
		/** The result card centered between the tabs. */
		rest: number;
	};

	/** Seeded by the round, so the server and client agree on every card. */
	function seeded(seed: string) {
		let h = 2166136261;
		for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
		return () => {
			h = (h + 0x6d2b79f5) | 0;
			let t = Math.imul(h ^ (h >>> 15), 1 | h);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	/** Decorative cards on the game's own curve, capped so they fit a card. */
	function filler(rand: () => number, count: number, prefix: string): Tile[] {
		return Array.from({ length: count }, (_, i) => ({
			id: `${prefix}-${i}`,
			multiplier: Math.min(1000, slideResult(rand))
		}));
	}

	/** Reel offset that puts card `index` at the center. */
	const positionOf = (index: number, offset = 0) => -(index * PITCH + CARD_WIDTH / 2 + offset);

	const INITIAL_REEL: ReelState = (() => {
		const rand = seeded('slide');
		// The center starts on 1.00×, so the stage reads as a fresh game, not a result.
		const tiles = [...filler(rand, CONTEXT, 'a'), { id: 'start', multiplier: 1 }, ...filler(rand, CONTEXT, 'b')];
		const at = positionOf(CONTEXT);
		return { tiles, landed: CONTEXT, round: null, from: at, to: at, rest: at };
	})();

	// Card faces by value: slate under 2×, warm to 10×, hot beyond; jackpot from
	// 100×. The history pills follow the same tiers. Cards are physical objects,
	// so they keep their colours in both themes.
	const FACE = {
		cool: 'bg-zinc-700 text-white',
		warm: 'bg-emerald-600 text-white',
		hot: 'bg-amber-400 text-amber-950',
		jackpot: 'bg-rose-600 text-white'
	} as const;
	const faceTier = (multiplier: number) => (multiplier >= 100 ? 'jackpot' : heat(multiplier));
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { History as HistoryIcon } from 'lucide-svelte';
	import Button from './button/button-base.svelte';
	import Select from './select.svelte';
	import SelectContent from './select-content.svelte';
	import SelectItem from './select-item.svelte';
	import SelectTrigger from './select-trigger.svelte';
	import SelectValue from './select-value.svelte';
	import GameHistory from './casino/game-history.svelte';
	import GameEyebrow from './casino/game-eyebrow.svelte';
	import SoundToggle from './casino/sound-toggle.svelte';
	import { createGameSounds, type GameSounds } from '../../game-sounds';
	import { createTickPlayer } from '../../tick-sound';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import {
		formatMultiplier as formatMultiplierSlide,
		formatShort as formatShortSlide,
		PRESS_GUARD
	} from './casino/game-parts.svelte';
	import { cn } from '../../utils';

	let {
		target: targetProp = $bindable(),
		defaultTarget = 2,
		onTargetChange,
		targets = TARGETS,
		bet: betProp = $bindable(),
		defaultBet = 1,
		onBetChange,
		currency = '$',
		formatAmount,
		getResult = slideResult,
		onResult,
		duration = 4,
		sound: soundProp = $bindable(),
		defaultSound = false,
		onSoundChange,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: SlideGameProps = $props();

	const t = useMessages('slideGame', slideGameMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const betInputId = untrack(() => `beui-slide-bet-${Math.random().toString(36).slice(2, 8)}`);
	let internalTarget = $state(untrack(() => defaultTarget));
	const target = $derived.by(() => {
		const rawTarget = targetProp ?? internalTarget;
		return Number.isFinite(rawTarget) ? Math.max(MIN_TARGET, rawTarget) : MIN_TARGET;
	});
	// The field keeps what the player typed ("1." mid-edit); a controlled bet
	// that disagrees with it replaces it.
	let draft = $state(untrack(() => String(betProp ?? defaultBet)));
	// The string check stops the loop for a bet the field can't hold (-1, NaN).
	$effect(() => {
		const controlledBet = betProp;
		const currentDraft = draft;
		untrack(() => {
			if (controlledBet !== undefined && controlledBet !== parseBet(currentDraft) && String(controlledBet) !== currentDraft) {
				draft = String(controlledBet);
			}
		});
	});
	const bet = $derived(betProp ?? parseBet(draft));
	let internalSound = $state(untrack(() => defaultSound));
	const soundOn = $derived(soundProp ?? internalSound);
	let phase = $state<Phase>('idle');
	let round = $state<Round | null>(null);
	let history = $state<GameHistoryEntry[]>([]);
	let announcement = $state('');
	let pendingRound = 0;
	let endedAt = Number.NEGATIVE_INFINITY;
	let lastTickAt = 0;
	let sounds: { tick: ReturnType<typeof createTickPlayer>; game: GameSounds } | null = null;
	$effect(() => {
		return () => {
			sounds?.tick.dispose();
			sounds?.game.dispose();
			sounds = null;
			pendingRound = 0;
		};
	});
	const getSounds = () => {
		if (!sounds) sounds = { tick: createTickPlayer(), game: createGameSounds() };
		return sounds;
	};

	const busy = $derived(phase === 'starting' || phase === 'sliding');
	// An empty or zero bet can't start a round.
	const noBet = $derived(bet <= 0);
	const blocked = $derived(busy || noBet);
	const validTargets = $derived(targets.filter((step) => step >= MIN_TARGET));
	const targetOptions = $derived(
		validTargets.includes(target) ? validTargets : [...validTargets, target].sort((a, b) => a - b)
	);
	const settled = $derived(phase === 'settled' && round !== null);
	const won = $derived(settled && round ? round.result >= round.target : undefined);

	function play() {
		if (blocked || performance.now() - endedAt < PRESS_GUARD) return;
		// Audio unlocks inside the click.
		if (soundOn) {
			getSounds().tick.prepare();
			getSounds().game.prepare();
		}
		roundCounter += 1;
		const id = roundCounter;
		const roundTarget = target;
		const roundBet = bet;
		const before = phase;
		pendingRound = id;
		phase = 'starting';
		announcement = '';
		Promise.resolve()
			.then(() => getResult())
			.then(
				(value) => {
					if (pendingRound !== id) return;
					round = { id, result: settleValue(value), target: roundTarget, bet: roundBet };
					phase = 'sliding';
					announcement = t('announceSliding', { target: formatShortSlide(roundTarget) });
				},
				() => {
					if (pendingRound !== id) return;
					phase = before;
					announcement = t('announceFailed');
				}
			);
	}

	function settleRound(ended: Round) {
		const win = ended.result >= ended.target;
		endedAt = performance.now();
		phase = 'settled';
		history = [{ id: ended.id, value: ended.result }, ...history].slice(0, HISTORY);
		announcement = t(win ? 'announceWin' : 'announceLoss', {
			result: formatMultiplierSlide(ended.result),
			target: formatShortSlide(ended.target)
		});
		if (win && soundOn) getSounds().game.cashOut();
		onResult?.(ended.result, ended.target, ended.bet);
	}

	// A tick per card reaching the center, at most one per 40ms: the opening rush
	// reads as a whirr and the last few cards click one by one.
	function crossCard() {
		if (!soundOn) return;
		const now = performance.now();
		if (now - lastTickAt < 40) return;
		lastTickAt = now;
		getSounds().tick.play();
	}

	function changeBet(textValue: string) {
		draft = textValue;
		onBetChange?.(parseBet(textValue));
	}
	function scaleBet(factor: number) {
		const next = Math.min(MAX_BET, Math.max(0.01, Math.round(bet * factor * 100) / 100));
		draft = next.toFixed(2);
		onBetChange?.(next);
	}
	function changeTarget(value: string) {
		const next = Number(value);
		if (targetProp === undefined) internalTarget = next;
		else targetProp = next;
		onTargetChange?.(next);
	}
	function toggleSound() {
		const next = !soundOn;
		if (next) {
			getSounds().tick.prepare();
			getSounds().game.prepare();
		}
		if (soundProp === undefined) internalSound = next;
		else soundProp = next;
		onSoundChange?.(next);
	}

	const roundTargetText = $derived(formatShortSlide(round?.target ?? target));
	// Matches slideResult's default 1% edge.
	const winOdds = $derived(99 / target);
	const winChanceText = $derived(winOdds < 0.01 ? '<0.01%' : `${winOdds.toFixed(2)}%`);
	const profitAmount = $derived(bet * (target - 1));

	// The strip of cards under the fixed edge tabs. A new round keeps the cards on
	// screen (mid-slide too), appends filler and the result, then slides to it.
	let reel = $state<ReelState>(INITIAL_REEL);
	let xOffset = $state(INITIAL_REEL.rest);
	let finishedRound = 0;
	let underIndex = INITIAL_REEL.landed;
	let builtForRound = 0;
	let playedForRound = 0;

	$effect(() => {
		void round;
		untrack(() => {
			if (!round || round.id === builtForRound) return;
			builtForRound = round.id;
			const current = Math.round((-xOffset - CARD_WIDTH / 2) / PITCH);
			const start = Math.max(0, current - CONTEXT);
			const kept = reel.tiles.slice(start, current + CONTEXT + 1);
			// Seeded by the result too, so each page load's first round differs.
			const rand = seeded(`${round.id}:${round.result}`);
			const landed = kept.length + SPIN_TILES;
			reel = {
				tiles: [
					...kept,
					...filler(rand, SPIN_TILES, `${round.id}-a`),
					{ id: `${round.id}-result`, multiplier: round.result },
					...filler(rand, TAIL, `${round.id}-b`)
				],
				landed,
				round,
				from: xOffset + start * PITCH,
				to: positionOf(landed, (rand() - 0.5) * CARD_WIDTH * LANDING_SPREAD),
				rest: positionOf(landed)
			};
		});
	});

	$effect(() => {
		void reel;
		let cancelled = false;
		let raf = 0;
		untrack(() => {
			const played = reel.round;
			if (!played || played.id === playedForRound) return;
			playedForRound = played.id;
			// Settles once per round, even if this effect replays.
			const finish = () => {
				if (finishedRound === played.id) return;
				finishedRound = played.id;
				settleRound(played);
			};
			// The rebuilt strip renumbers the card under the tabs; sync the index
			// first so the jump doesn't tick.
			underIndex = Math.round((-reel.from - CARD_WIDTH / 2) / PITCH);
			xOffset = reel.from;
			if (reduce) {
				xOffset = reel.rest;
				finish();
				return;
			}
			const fromX = reel.from;
			const toX = reel.to;
			const restX = reel.rest;
			const slideMs = Math.max(0, duration) * 1000;
			const startedAt = performance.now();
			let detentPos = toX;
			let detentVel = 0;
			let detentStartedAt = 0;
			let lastFrameAt = startedAt;
			const step = (now: number) => {
				if (cancelled) return;
				raf = requestAnimationFrame(step);
				const dt = Math.min(0.05, Math.max(0, (now - lastFrameAt) / 1000));
				lastFrameAt = now;
				if (detentStartedAt === 0) {
					const p = slideMs > 0 ? Math.min(1, (now - startedAt) / slideMs) : 1;
					xOffset = fromX + (toX - fromX) * slideEaseFn(p);
					if (p >= 1) {
						detentStartedAt = now;
						detentPos = xOffset;
						detentVel = 0;
					}
				} else {
					// The detent click: a short underdamped spring into place.
					const subSteps = 4;
					const h = dt / subSteps;
					for (let i = 0; i < subSteps; i++) {
						detentVel += (-DETENT_STIFFNESS * (detentPos - restX) - DETENT_DAMPING * detentVel) * h;
						detentPos += detentVel * h;
					}
					xOffset = detentPos;
					if (
						(Math.abs(detentPos - restX) < 0.05 && Math.abs(detentVel) < 0.5) ||
						now - detentStartedAt > 1500
					) {
						xOffset = restX;
						cancelAnimationFrame(raf);
						finish();
						return;
					}
				}
				// A tick each time a new card reaches the center.
				const count = reel.tiles.length;
				const index = Math.min(count - 1, Math.max(0, Math.round((-xOffset - CARD_WIDTH / 2) / PITCH)));
				if (index !== underIndex) {
					underIndex = index;
					crossCard();
				}
			};
			raf = requestAnimationFrame(step);
		});
		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
		};
	});

	const reelTone = $derived(
		won === true ? 'text-primary' : won === false ? 'text-rose-500' : busy ? 'text-primary' : 'text-foreground/50'
	);
	// Pips mark the sliding round's target, and the next one otherwise
	// (while starting, `round` is still the last one).
	const goalTarget = $derived(phase === 'sliding' && round ? round.target : target);
</script>

{#snippet edgeTab(side: 'top' | 'bottom')}
	<svg
		aria-hidden="true"
		viewBox="0 0 36 15"
		class={cn(
			'absolute left-1/2 w-9 -translate-x-1/2 fill-current transition-colors duration-150 ease-out',
			side === 'top' ? 'top-0' : 'bottom-0 rotate-180',
			reelTone
		)}
		style="height: {TAB_HEIGHT}px;"
	>
		<path d="M0 0h36v2a2 2 0 0 1-2 2h-9.5l-5.2 9.4a1.5 1.5 0 0 1-2.6 0L11.5 4H2a2 2 0 0 1-2-2Z" />
	</svg>
{/snippet}

<section aria-label={ariaLabel ?? t('label')} class={cn('@container w-full max-w-3xl', className)}>
	<!-- 24px card corners = 12px panel and stage corners + 12px padding. Under
		36rem the stage stacks over the controls; at 36rem it keeps ~350px beside them. -->
	<div class="flex flex-col-reverse gap-3 rounded-3xl border border-border p-3 @min-[36rem]:flex-row">
		<div class="flex shrink-0 flex-col gap-3 @min-[36rem]:w-56">
			<div class="grid grid-cols-2 gap-3 @min-[36rem]:grid-cols-1">
				<div class="flex min-w-0 flex-col gap-1.5">
					<label for={betInputId} class="text-xs font-medium text-muted-foreground">
						{t('betAmount')}
					</label>
					<div
						class={cn(
							'flex h-10 items-center gap-0.5 rounded-full border bg-background pr-1 pl-3 transition-colors focus-within:ring-2 focus-within:ring-foreground/20',
							noBet ? 'border-rose-500/60' : 'border-border hover:border-(--color-border-strong)'
						)}
					>
						{#if currency}
							<span aria-hidden="true" class="pr-0.5 text-sm font-medium text-muted-foreground">{currency}</span>
						{/if}
						<input
							id={betInputId}
							aria-invalid={noBet || undefined}
							inputmode="decimal"
							autocomplete="off"
							value={draft}
							oninput={(event) => changeBet(event.currentTarget.value)}
							disabled={busy}
							class="w-full min-w-0 bg-transparent text-sm font-medium text-foreground tabular-nums outline-none disabled:opacity-50"
						/>
						<Button
							variant="ghost"
							size="sm"
							pressScale={0.96}
							class="h-8 rounded-full px-2.5 tabular-nums"
							onclick={() => scaleBet(0.5)}
							disabled={busy}
							aria-label={t('halveBet')}
						>
							½
						</Button>
						<Button
							variant="ghost"
							size="sm"
							pressScale={0.96}
							class="h-8 rounded-full px-2.5 tabular-nums"
							onclick={() => scaleBet(2)}
							disabled={busy}
							aria-label={t('doubleBet')}
						>
							2×
						</Button>
					</div>
				</div>
				<div class="flex min-w-0 flex-col gap-1.5">
					<span aria-hidden="true" class="text-xs font-medium text-muted-foreground">{t('target')}</span>
					<Select value={String(target)} onValueChange={changeTarget} disabled={busy}>
						<SelectTrigger class="h-10 rounded-full tabular-nums">
							<span class="sr-only">{t('target')} </span>
							<SelectValue placeholder={formatShortSlide(target)} />
						</SelectTrigger>
						<SelectContent>
							{#each targetOptions as step (step)}
								<SelectItem value={String(step)}>{formatShortSlide(step)}</SelectItem>
							{/each}
						</SelectContent>
					</Select>
				</div>
			</div>

			<dl
				class="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 px-3 py-2.5 text-xs @min-[36rem]:grid-cols-1 @min-[36rem]:gap-2"
			>
				<div class="flex items-center justify-between gap-2">
					<dt class="text-muted-foreground">{t('winChance')}</dt>
					<dd class="font-medium tabular-nums">{winChanceText}</dd>
				</div>
				<div class="flex items-center justify-between gap-2">
					<dt class="text-muted-foreground">{t('profitOnWin')}</dt>
					<dd class="font-medium tabular-nums">
						{formatAmount ? formatAmount(profitAmount) : `${currency}${AMOUNT.format(profitAmount)}`}
					</dd>
				</div>
			</dl>

			<Button
				class={cn(
					'h-12 w-full rounded-full text-base tabular-nums aria-disabled:opacity-60 aria-disabled:hover:bg-primary @min-[36rem]:mt-auto',
					busy ? 'aria-disabled:cursor-wait' : 'aria-disabled:cursor-not-allowed'
				)}
				aria-disabled={blocked || undefined}
				aria-busy={busy || undefined}
				pressScale={blocked ? 1 : 0.96}
				onclick={play}
				onkeydown={(event: KeyboardEvent) => {
					// A held Enter repeats clicks; it would start rounds on its own.
					if (event.repeat && event.key === 'Enter') event.preventDefault();
				}}
			>
				{t(
					phase === 'starting'
						? 'starting'
						: phase === 'sliding'
							? 'sliding'
							: noBet
								? 'enterBet'
								: settled
									? 'slideAgain'
									: 'slide'
				)}
			</Button>
		</div>

		<div class="flex min-w-0 flex-1 flex-col gap-2">
			<div class="flex h-8 items-center gap-2 pl-1">
				<HistoryIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted-foreground" stroke-width="1.75" />
				<GameHistory
					history={history}
					reduce={reduce}
					tier={faceTier}
					aria-label={t('recentSlides')}
					emptyLabel={t('recentEmpty')}
					class="min-w-0 flex-1"
				/>
				<SoundToggle on={soundOn} onToggle={toggleSound} label={t('sound')} />
			</div>

			<!-- The stage is the reel alone, so the edge tabs can hang from its edges. -->
			<div
				aria-hidden="true"
				class="relative flex-1 overflow-hidden rounded-xl bg-muted/40 ring-1 ring-border/50 ring-inset"
				style="min-height: {CARD_HEIGHT * CENTER_SCALE + 2 * (TAB_HEIGHT + TAB_CLEARANCE)}px;"
			>
				<!-- Cards fade out at the sides; the stage and its tabs don't. -->
				<div
					class="absolute inset-0 [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)]"
					style="perspective: 900px;"
				>
					<div
						class="absolute inset-y-0 left-1/2 flex items-center"
						style="transform: translateX({xOffset}px); gap: {GAP}px; transform-style: preserve-3d;"
					>
						{#each reel.tiles as tile, index (tile.id)}
							{@const centerPos = index * PITCH + CARD_WIDTH / 2}
							{@const dist = (xOffset + centerPos) / PITCH}
							{@const cardScale = Math.max(MIN_SCALE, CENTER_SCALE - SCALE_STEP * Math.abs(dist))}
							{@const cardRotateY = Math.max(-MAX_TURN, Math.min(MAX_TURN, dist * TURN_STEP))}
							{@const cardOpacity = Math.max(MIN_FADE, 1 - FADE_STEP * Math.abs(dist))}
							{@const parts = formatMultiplierSlide(tile.multiplier).replace('×', '').split('.')}
							{@const wholePart = parts[0]}
							{@const decimalPart = parts[1]}
							{@const isLanded = settled && index === reel.landed}
							{@const isDim = settled && index !== reel.landed}
							<div
								class="shrink-0"
								style="width: {CARD_WIDTH}px; height: {CARD_HEIGHT}px; transform: rotateY({cardRotateY}deg) scale({cardScale}); opacity: {cardOpacity};"
							>
								<div
									class={cn(
										'relative flex size-full flex-col items-center justify-center rounded-xl tabular-nums',
										// A flat face: a hairline, one lit top edge and a soft drop give it depth.
										'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),inset_0_1px_0_rgb(255_255_255/0.3),0_12px_24px_-10px_rgb(0_0_0/0.6)]',
										'transition-opacity duration-200 ease-out',
										FACE[faceTier(tile.multiplier)],
										isDim && 'opacity-55',
										isLanded && !reduce && 'beui-card-lock'
									)}
								>
									<!-- Four or more whole digits (1000×, 12.5K×) drop a size to stay inside the card. -->
									<span class={cn('leading-none font-semibold tracking-tight', (wholePart ?? '').length >= 4 ? 'text-base' : 'text-xl')}>
										{wholePart}{#if decimalPart}<span class="text-[0.7em]">.{decimalPart}</span>{/if}<span class="ml-0.5 text-[0.7em] opacity-70">×</span>
									</span>
									{#if tile.multiplier >= goalTarget}
										<span class="absolute bottom-2.5 h-1 w-5 rounded-full bg-current opacity-60"></span>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>
				<!-- After the strip, so they paint over cards turning out of the 3D plane. -->
				{@render edgeTab('top')}
				{@render edgeTab('bottom')}
			</div>

			<div class="flex h-8 items-center justify-center">
				<GameEyebrow
					label={phase === 'starting'
						? t('stateStarting')
						: phase === 'sliding'
							? t('stateSliding', { target: roundTargetText })
							: won === true
								? t('stateWon', { target: roundTargetText })
								: won === false
									? t('stateMissed', { target: roundTargetText })
									: t('stateIdle', { chance: winChanceText, target: formatShortSlide(target) })}
					eyebrowState={busy ? 'live' : won === true ? 'won' : won === false ? 'lost' : 'idle'}
					reduce={reduce}
				/>
			</div>
		</div>
	</div>
	<p aria-live="polite" class="sr-only">{announcement}</p>
</section>

<style>
	.beui-card-lock {
		animation: beui-card-lock 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-card-lock {
		0% {
			transform: scale(1);
		}
		40% {
			transform: scale(1.08);
		}
		100% {
			transform: scale(1);
		}
	}
</style>
