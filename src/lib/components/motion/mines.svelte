<script lang="ts" module>
	export { formatMultiplier } from './casino/game-parts.svelte';

	export type MinesTile = 'gem' | 'mine';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const minesMessages = {
		label: 'Mines',
		mineCount: 'Mine count',
		mineOne: '{count} mine',
		mineMany: '{count} mines',
		multiplier: 'Multiplier',
		multiplierLost: 'Multiplier lost',
		oddsNext: '{percent}% safe · next {multiplier}',
		oddsFirst: 'First pick {percent}% safe',
		tiles: 'Tiles',
		tile: 'Row {row}, column {column}, {state}',
		tileHidden: 'hidden',
		tileGemNotPicked: 'gem, not picked',
		tileMineNotPicked: 'mine, not picked',
		tileGemPicked: 'gem, pick {pick}',
		tileMineHit: 'mine, hit',
		start: 'Start',
		cashOut: 'Cash out {multiplier}',
		playAgain: 'Play again',
		sound: 'Sound',
		roundStarted: 'Round started with {mines}.',
		gemFound: 'Gem. {multiplier}.',
		mineFound: 'Mine. The round is over.',
		cashedOutAt: 'Cashed out at {multiplier}.',
		hideResult: 'Hide result and show the board',
		roundResult: 'Round result',
		cashedOut: 'Cashed out',
		mineHit: 'Mine hit',
		gems: 'Gems',
		gemsOf: '{gems} of {total}',
		mines: 'Mines',
		oddsBeaten: 'Odds beaten',
		oddsBeatenValue: '1 in {odds}',
		lostOnPick: 'Lost on pick'
	};

	export type MinesMessages = typeof minesMessages;

	export interface MinesProps {
		/** Tiles per side, rounded, at least 2. Default 5 (a 5 × 5 board). Changing it ends the round. */
		size?: number;
		/** Mines on the board (controlled via `bind:mines`), rounded and kept between 1 and tiles − 1. Takes effect from the next round. */
		mines?: number;
		/** Initial mine count when uncontrolled. Default 3. */
		defaultMines?: number;
		/** Called when the mine count changes between rounds. */
		onMinesChange?: (mines: number) => void;
		/** Called for every tile picked during a round; a mine reports multiplier 0 and ends it. */
		onReveal?: (tile: number, result: MinesTile, multiplier: number) => void;
		/** Called when the player cashes out, or clears every gem. */
		onCashOut?: (multiplier: number, gems: number) => void;
		/** Play synthesized sounds (controlled via `bind:sound`): gem chimes, a mine blast and a cash-out arpeggio. */
		sound?: boolean;
		/** Initial sound state when uncontrolled. Default false. */
		defaultSound?: boolean;
		/** Called when the sound button is toggled. */
		onSoundChange?: (sound: boolean) => void;
		/** Show the result card when a round ends. Default true. */
		showResult?: boolean;
		/** Accessible name for the game. Default "Mines". */
		'aria-label'?: string;
		/** Override built-in text for this instance. */
		labels?: Partial<MinesMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	type Phase = 'idle' | 'playing' | 'busted' | 'cashed';

	/**
	 * Fair payout after `gems` safe picks on a board of `tiles` with `mines`:
	 * the inverse of the chance of picking that many gems in a row. `mines` is
	 * kept between 0 and tiles − 1 and `gems` between 0 and the safe tiles, so
	 * the result is always finite.
	 */
	export function minesMultiplier(tiles: number, mines: number, gems: number) {
		const safeMines = Math.max(0, Math.min(Math.round(mines), tiles - 1));
		const safeGems = Math.max(0, Math.min(Math.round(gems), tiles - safeMines));
		let result = 1;
		for (let i = 0; i < safeGems; i++) result *= (tiles - i) / (tiles - safeMines - i);
		return result;
	}

	// Revealed icons arrive from a quarter size, transparent and blurred, on a
	// spring with no bounce. A round's closing reveal ripples outward from the
	// last pick, one ring of tiles every 25ms.
	const RIPPLE_STEP = 0.025;
	// The cash-out pulse runs through the picked gems 40ms apart over 350ms, in
	// seconds. The result opens once the last tile's closing animation is done.
	const PULSE_STEP = 0.04;
	const PULSE_TIME = 0.35;

	/** Rings between two tiles: 0 for the same tile, 1 for its neighbours. */
	function ringFrom(from: number, tile: number, boardSize: number) {
		return Math.max(
			Math.abs(Math.floor(tile / boardSize) - Math.floor(from / boardSize)),
			Math.abs((tile % boardSize) - (from % boardSize))
		);
	}

	// The classic minesweeper mine: a solid ball (so it never reads as a sun),
	// four thick spikes on the axes and four shorter ones on the diagonals.
	const SPIKES = Array.from({ length: 8 }, (_, i) => {
		const angle = (i * Math.PI) / 4;
		const main = i % 2 === 0;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const reach = main ? 10.5 : 9;
		return { main, x1: 12 + cos * 6, y1: 12 + sin * 6, x2: 12 + cos * reach, y2: 12 + sin * reach };
	});

	// The ticket's tear line sits this far down; the side notches are cut there.
	const TEAR = 104;
	const NOTCH_MASK = `radial-gradient(circle 9px at 0 ${TEAR}px, transparent 98%, black), radial-gradient(circle 9px at 100% ${TEAR}px, transparent 98%, black)`;
	const TICKET_SHADOW =
		'[filter:drop-shadow(0_1px_1px_rgb(0_0_0/0.12))_drop-shadow(0_12px_16px_rgb(0_0_0/0.3))]';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Gem, Volume2, VolumeX } from 'lucide-svelte';
	import ActionSwapIcon from './action-swap/action-swap-icon.svelte';
	import AdaptiveStepper from './adaptive-stepper.svelte';
	import AdaptiveStepperDecrement from './adaptive-stepper-decrement.svelte';
	import AdaptiveStepperIncrement from './adaptive-stepper-increment.svelte';
	import AdaptiveStepperValue from './adaptive-stepper-value.svelte';
	import Button from './button/button-base.svelte';
	import NumberTicker from './number-ticker.svelte';
	import Tooltip from './tooltip/tooltip.svelte';
	import { createGameSounds, type GameSounds } from '../../game-sounds';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { formatMultiplier as formatMultiplierValue, formatOdds } from './casino/game-parts.svelte';
	import { cn } from '../../utils';
	import type { Snippet } from 'svelte';

	let {
		size: sizeProp = 5,
		mines: minesProp = $bindable(),
		defaultMines = 3,
		onMinesChange,
		onReveal,
		onCashOut,
		sound: soundProp = $bindable(),
		defaultSound = false,
		onSoundChange,
		showResult = true,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: MinesProps = $props();

	const t = useMessages('mines', minesMessages, () => labels);
	const mineCountText = (count: number) => t(count === 1 ? 'mineOne' : 'mineMany', { count });
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const size = $derived(Math.max(2, Math.round(sizeProp) || 2));
	const tiles = $derived(size * size);
	let internalMines = $state(untrack(() => defaultMines));
	const chosenMines = $derived(
		Math.min(Math.max(1, Math.round(minesProp ?? internalMines) || 1), tiles - 1)
	);
	let phase = $state<Phase>('idle');
	let mineSet = $state<ReadonlySet<number>>(new Set());
	let picked = $state<number[]>([]);
	let cursor = $state(0);
	let announcement = $state('');
	let resultOpen = $state(false);
	let sectionEl = $state<HTMLElement | null>(null);
	let mainButtonEl = $state<HTMLButtonElement>();
	let boardEl = $state<HTMLDivElement | null>(null);
	let waveRun = $state(0);

	function resetBoard() {
		phase = 'idle';
		picked = [];
		mineSet = new Set();
		resultOpen = false;
	}

	// A new size renumbers every tile, so the mines placed for the old board no
	// longer match it. End the round when the board size changes.
	let prevSize = untrack(() => size);
	$effect(() => {
		void size;
		untrack(() => {
			if (prevSize === size) return;
			prevSize = size;
			resetBoard();
			cursor = 0;
		});
	});

	// Once a round starts, its payout follows the mines actually on the board,
	// even if a controlled `mines` changes before the next round.
	const mines = $derived(phase === 'idle' ? chosenMines : mineSet.size);
	const gems = $derived(picked.filter((tile) => !mineSet.has(tile)).length);
	const multiplier = $derived(minesMultiplier(tiles, mines, gems));
	const nextMultiplier = $derived(minesMultiplier(tiles, mines, gems + 1));
	const over = $derived(phase === 'busted' || phase === 'cashed');
	// Chance the next pick is a gem.
	const safeChance = $derived((tiles - mines - gems) / (tiles - gems));
	const lastPick = $derived(picked.at(-1) ?? Math.floor(tiles / 2));
	// Turning showResult off hides an open ticket too.
	const resultShown = $derived(resultOpen && showResult && over);
	const presence = usePresence(() => resultShown, () => 160);

	let internalSound = $state(untrack(() => defaultSound));
	const soundOn = $derived(soundProp ?? internalSound);
	let player: GameSounds | null = null;
	const getPlayer = () => {
		if (!player) player = createGameSounds();
		return player;
	};
	$effect(() => {
		return () => {
			player?.dispose();
			player = null;
		};
	});

	function setMines(value: number) {
		// A finished board shows the old count's mines; clear it for the new one.
		if (over) resetBoard();
		if (minesProp === undefined) internalMines = value;
		else minesProp = value;
		onMinesChange?.(value);
	}

	function closeResult() {
		resultOpen = false;
		mainButtonEl?.focus();
	}

	function start() {
		resetBoard();
		// Mines are placed when the round starts, never on the server.
		const order = Array.from({ length: tiles }, (_, i) => i);
		for (let i = order.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}
		mineSet = new Set(order.slice(0, chosenMines));
		phase = 'playing';
		waveRun += 1;
		announcement = t('roundStarted', { mines: mineCountText(chosenMines) });
		if (soundOn) getPlayer().prepare();
	}

	function cashOut(finalGems = gems) {
		if (phase !== 'playing' || finalGems === 0) return;
		const value = minesMultiplier(tiles, mines, finalGems);
		phase = 'cashed';
		announcement = t('cashedOutAt', { multiplier: formatMultiplierValue(value) });
		if (soundOn) getPlayer().cashOut();
		onCashOut?.(value, finalGems);
	}

	function pick(tile: number) {
		if (phase !== 'playing' || picked.includes(tile)) return;
		picked = [...picked, tile];
		if (mineSet.has(tile)) {
			phase = 'busted';
			announcement = t('mineFound');
			if (soundOn) getPlayer().mine();
			onReveal?.(tile, 'mine', 0);
			return;
		}
		const found = gems + 1;
		const value = minesMultiplier(tiles, mines, found);
		if (soundOn) getPlayer().gem(found);
		onReveal?.(tile, 'gem', value);
		if (found === tiles - mines) {
			cashOut(found);
			return;
		}
		announcement = t('gemFound', { multiplier: formatMultiplierValue(value) });
	}

	function tileButton(tile: number) {
		return boardEl?.querySelector<HTMLButtonElement>(`[data-tile="${tile}"]`) ?? null;
	}

	function onTileKeyDown(event: KeyboardEvent, tile: number) {
		const row = Math.floor(tile / size);
		const col = tile % size;
		const target = {
			ArrowRight: row * size + Math.min(size - 1, col + 1),
			ArrowLeft: row * size + Math.max(0, col - 1),
			ArrowDown: Math.min(size - 1, row + 1) * size + col,
			ArrowUp: Math.max(0, row - 1) * size + col,
			Home: row * size,
			End: row * size + size - 1
		}[event.key];
		if (target === undefined) return;
		event.preventDefault();
		cursor = target;
		tileButton(target)?.focus();
	}

	function tileStateText(content: MinesTile | null, isPicked: boolean, order: number) {
		if (!content) return t('tileHidden');
		if (!isPicked) return t(content === 'mine' ? 'tileMineNotPicked' : 'tileGemNotPicked');
		return content === 'mine' ? t('tileMineHit') : t('tileGemPicked', { pick: order + 1 });
	}

	// When the board's closing animation ends, in seconds: unpicked tiles
	// reveal in a ripple from the last pick, and picked gems pulse on a cash out.
	const closingEnd = $derived.by(() => {
		if (!over) return 0;
		let end = 0;
		for (let tile = 0; tile < tiles; tile++) {
			const order = picked.indexOf(tile);
			const tileEnd =
				order === -1
					? ringFrom(lastPick, tile, size) * RIPPLE_STEP + 0.3
					: phase === 'cashed' && !reduce
						? order * PULSE_STEP + PULSE_TIME
						: 0;
			end = Math.max(end, tileEnd);
		}
		return end;
	});

	// The ticket rises once the closing animation has played. A timer, not an
	// animation callback, so a cut-short animation can't keep it shut; a new
	// round or a reset clears it.
	$effect(() => {
		if (!over || !showResult) return;
		const id = setTimeout(() => {
			// The main button already says Play again, so a player still on the
			// board lands there. Focus elsewhere on the page stays put.
			if (sectionEl?.contains(document.activeElement)) mainButtonEl?.focus({ preventScroll: true });
			resultOpen = true;
		}, closingEnd * 1000);
		return () => clearTimeout(id);
	});

	function toggleSound() {
		const nextSound = !soundOn;
		if (nextSound) getPlayer().prepare();
		if (soundProp === undefined) internalSound = nextSound;
		else soundProp = nextSound;
		onSoundChange?.(nextSound);
	}

	const cashedResult = $derived(phase === 'cashed');
	const hitTile = $derived(picked.at(-1));
	const miniMapGap = $derived(size > 10 ? 1 : 3);
</script>

{#snippet mineGlyph(glyphClass: string)}
	<svg
		aria-hidden="true"
		viewBox="0 0 24 24"
		fill="currentColor"
		stroke="currentColor"
		stroke-linecap="round"
		class={glyphClass}
	>
		{#each SPIKES as spike (`${spike.x2.toFixed(2)}-${spike.y2.toFixed(2)}`)}
			<line x1={spike.x1} y1={spike.y1} x2={spike.x2} y2={spike.y2} stroke-width={spike.main ? 2.5 : 2} />
		{/each}
		<circle cx="12" cy="12" r="6.5" stroke="none" />
		<circle cx="9.75" cy="9.75" r="1.6" fill="white" fill-opacity="0.75" stroke="none" />
	</svg>
{/snippet}

{#snippet mineStepperValue(value: number)}
	<span class="inline-flex items-center gap-1.5">
		{@render mineGlyph('size-4 text-muted-foreground')}
		{value}
	</span>
{/snippet}

{#snippet soundTip()}
	{t('sound')}
{/snippet}

{#snippet volumeOnIcon()}
	<Volume2 aria-hidden="true" class="size-4" />
{/snippet}

{#snippet volumeOffIcon()}
	<VolumeX aria-hidden="true" class="size-4" />
{/snippet}

{#snippet ticketRow(rowLabel: string, rowValue: string | number)}
	<div class="flex justify-between gap-2 whitespace-nowrap">
		<dt class="text-muted-foreground">{rowLabel}</dt>
		<dd class="font-medium tabular-nums">{rowValue}</dd>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions a11y_no_noninteractive_tabindex a11y_no_static_element_interactions -->
<section
	bind:this={sectionEl}
	aria-label={ariaLabel ?? t('label')}
	class={cn('flex w-full max-w-md flex-col gap-4', className)}
	onkeydown={(event) => {
		if (event.key !== 'Escape' || !resultShown) return;
		// Escape is used up here; an enclosing dialog must not close too.
		event.stopPropagation();
		closeResult();
	}}
>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<AdaptiveStepper
			value={chosenMines}
			onValueChange={setMines}
			min={1}
			max={tiles - 1}
			disabled={phase === 'playing'}
			formatValueText={mineCountText}
			aria-label={t('mineCount')}
		>
			<AdaptiveStepperDecrement />
			<AdaptiveStepperValue children={mineStepperValue as unknown as Snippet<[number]>} />
			<AdaptiveStepperIncrement />
		</AdaptiveStepper>

		<div class="text-right">
			<div class="text-2xl font-medium text-foreground">
				{#if phase === 'busted'}
					<!-- The multiplier is lost: struck through, as on the ticket. A plain
						span, since a line-through skips the ticker's inline-block digits. -->
					<span class="text-muted-foreground tabular-nums line-through decoration-2">
						{formatMultiplierValue(multiplier)}
					</span>
				{:else}
					<NumberTicker value={multiplier} decimals={2} format={formatOdds} suffix="×" startOnView={false} duration={0.35} />
				{/if}
			</div>
			<p class="flex items-center justify-end gap-1.5 text-xs text-muted-foreground tabular-nums">
				{#if over}
					{t(phase === 'busted' ? 'multiplierLost' : 'multiplier')}
				{:else}
					<!-- A small ring that fills with the chance the next pick is safe. -->
					<svg aria-hidden="true" viewBox="0 0 14 14" class="size-3.5 -rotate-90">
						<circle cx="7" cy="7" r="5.5" fill="none" stroke-width="2" class="stroke-foreground/10" />
						<circle
							cx="7"
							cy="7"
							r="5.5"
							fill="none"
							stroke-width="2"
							stroke-linecap="round"
							pathLength="1"
							class={cn(
								safeChance < 0.5 ? 'stroke-rose-500 dark:stroke-rose-400' : 'stroke-primary',
								reduce ? undefined : 'beui-odds-ring'
							)}
							style="stroke-dasharray: 1; stroke-dashoffset: {1 - safeChance};"
						/>
					</svg>
					{phase === 'playing'
						? t('oddsNext', { percent: Math.round(safeChance * 100), multiplier: formatMultiplierValue(nextMultiplier) })
						: t('oddsFirst', { percent: Math.round(safeChance * 100) })}
				{/if}
			</p>
		</div>
	</div>

	<!-- Board panel: 12px tiles + 12px padding give the 24px outer radius. -->
	<div bind:this={boardEl} class="relative rounded-3xl bg-muted/40 p-3">
		<!-- Under the result card the tiles leave the tab order. -->
		{#key waveRun}
			<fieldset
				inert={resultShown}
				class="m-0 grid min-w-0 gap-2 border-0 p-0"
				style="grid-template-columns: repeat({size}, minmax(0, 1fr));"
			>
				<legend class="sr-only">{t('tiles')}</legend>
				{#each Array.from({ length: tiles }, (_, tile) => tile) as tile (tile)}
					{@const isPicked = picked.includes(tile)}
					{@const isMine = mineSet.has(tile)}
					{@const shown = isPicked || over}
					{@const content: MinesTile | null = shown ? (isMine ? 'mine' : 'gem') : null}
					{@const hit = isPicked && isMine}
					{@const row = Math.floor(tile / size)}
					{@const col = tile % size}
					{@const ripple = ringFrom(lastPick, tile, size)}
					{@const order = picked.indexOf(tile)}
					{@const celebrate = phase === 'cashed' && isPicked && !reduce}
					{@const interactive = phase === 'playing' && !isPicked}
					{@const waveDelay = (Math.floor(tile / size) + (tile % size)) * 0.025}
					<button
						type="button"
						data-tile={tile}
						tabindex={tile === cursor ? 0 : -1}
						aria-disabled={!interactive}
						aria-label={t('tile', { row: row + 1, column: col + 1, state: tileStateText(content, isPicked, order) })}
						onfocus={() => (cursor = tile)}
						onclick={() => pick(tile)}
						onkeydown={(event) => onTileKeyDown(event, tile)}
						class={cn(
							'relative grid aspect-square place-items-center rounded-xl border outline-none',
							// The mine's shockwave paints over its neighbours.
							hit && 'z-10',
							'transition-[translate,scale,background-color,border-color] duration-150 ease-out',
							'focus-visible:ring-2 focus-visible:ring-ring',
							interactive
								? 'cursor-pointer border-border bg-card hover:-translate-y-0.5 hover:border-(--color-border-strong) active:scale-[0.96]'
								: 'cursor-default border-transparent',
							!interactive && !shown && 'bg-card/60',
							content === 'gem' && (isPicked ? 'bg-primary/15' : 'bg-card/40'),
							content === 'mine' && (hit ? 'bg-rose-500/20' : 'bg-card/40'),
							!reduce && waveRun > 0 && phase === 'playing' && 'beui-tile-wave',
							!reduce && isPicked && !isMine && 'beui-gem-pop',
							hit && !reduce && 'beui-mine-shake'
						)}
						style={!reduce && waveRun > 0 && phase === 'playing' ? `animation-delay: ${waveDelay}s;` : undefined}
					>
						{#if hit && !reduce}
							<span
								aria-hidden="true"
								class="beui-shockwave pointer-events-none absolute inset-0 rounded-xl border-2 border-rose-500"
							></span>
						{/if}
						{#if isPicked && !isMine}
							<span
								aria-hidden="true"
								class="beui-pick-order absolute top-1.5 left-2 text-[11px] font-medium text-primary/70 tabular-nums"
							>
								{order + 1}
							</span>
						{/if}
						{#if content}
							{#key content}
								<span
									aria-hidden="true"
									class={cn(
										'grid place-items-center',
										content === 'gem' ? 'text-primary' : 'text-rose-500 dark:text-rose-400',
										isPicked ? 'opacity-100' : 'opacity-40',
										reduce ? 'beui-icon-fade' : celebrate ? 'beui-icon-celebrate' : 'beui-icon-in'
									)}
									style="--d: {celebrate ? order * PULSE_STEP : isPicked ? 0 : ripple * RIPPLE_STEP}s; --end-o: {isPicked ? 1 : 0.4};"
								>
									{#if content === 'gem'}
										<Gem class="size-[45%] min-h-5 min-w-5" stroke-width="2" />
									{:else}
										{@render mineGlyph('size-[45%] min-h-5 min-w-5')}
									{/if}
								</span>
							{/key}
						{/if}
					</button>
				{/each}
			</fieldset>
		{/key}

		{#if presence.present}
			<button
				type="button"
				aria-label={t('hideResult')}
				onclick={closeResult}
				inert={!presence.isPresent || undefined}
				class={cn(
					'absolute inset-0 z-20 cursor-default rounded-3xl bg-background/55 outline-none backdrop-blur-[2px] focus-visible:ring-2 focus-visible:ring-ring',
					presence.isPresent ? 'beui-ticket-fade' : 'beui-ticket-fade-out'
				)}
			></button>
			<div inert={!presence.isPresent} class="pointer-events-none absolute inset-0 z-20 grid place-items-center p-4">
				<div
					role="group"
					aria-label={t('roundResult')}
					class={cn(
						'w-full max-w-[17rem]',
						TICKET_SHADOW,
						reduce ? undefined : presence.isPresent ? 'beui-ticket-in' : 'beui-ticket-out'
					)}
				>
					<!--
						A ticket stub, notched at a dashed tear line. Inside, chunks arrive
						in reading order: outcome, multiplier, stats, then the run replays
						on the mini map in pick order.
					-->
					<div
						class="@container w-full rounded-2xl bg-card text-foreground"
						style="-webkit-mask-image: {NOTCH_MASK}; -webkit-mask-composite: source-in; mask-image: {NOTCH_MASK}; mask-composite: intersect;"
					>
						<div
							class={cn(
								'flex flex-col items-center justify-center gap-1 rounded-t-2xl px-5 text-center',
								cashedResult ? 'bg-primary/10' : 'bg-rose-500/10'
							)}
							style="height: {TEAR}px;"
						>
							<div class={reduce ? undefined : 'beui-ticket-chunk'} style="animation-delay: 0.05s;">
								<p
									class={cn(
										'text-xs font-medium tracking-wide uppercase',
										cashedResult ? 'text-primary' : 'text-rose-600 dark:text-rose-400'
									)}
								>
									{t(cashedResult ? 'cashedOut' : 'mineHit')}
								</p>
							</div>
							<div class={reduce ? undefined : 'beui-ticket-chunk'} style="animation-delay: 0.1s;">
								<p class={cn('text-3xl font-semibold', !cashedResult && 'text-muted-foreground line-through decoration-2')}>
									{#if cashedResult}
										<NumberTicker
											value={multiplier}
											decimals={2}
											format={formatOdds}
											suffix="×"
											startOnView={false}
											duration={0.6}
											stagger={0.05}
										/>
									{:else}
										<span class="tabular-nums">{formatMultiplierValue(multiplier)}</span>
									{/if}
								</p>
							</div>
						</div>
						<div aria-hidden="true" class="mx-4 border-t-2 border-dashed border-border"></div>
						<div class="flex items-center gap-4 px-5 pt-4 pb-5">
							<div class={cn('flex-1', reduce ? undefined : 'beui-ticket-chunk')} style="animation-delay: 0.18s;">
								<dl class="grid gap-1.5 text-xs">
									{@render ticketRow(t('gems'), t('gemsOf', { gems, total: tiles - mines }))}
									{@render ticketRow(t('mines'), mines)}
									{@render ticketRow(
										t(cashedResult ? 'oddsBeaten' : 'lostOnPick'),
										cashedResult ? t('oddsBeatenValue', { odds: formatOdds(multiplier) }) : picked.length
									)}
								</dl>
							</div>
							<!-- A narrow ticket keeps the stats on one line each and drops the map. -->
							<div class={cn('@max-[15rem]:hidden', reduce ? undefined : 'beui-ticket-chunk')} style="animation-delay: 0.24s;">
								<div
									aria-hidden="true"
									class="grid shrink-0"
									style="grid-template-columns: repeat({size}, minmax(0, 1fr)); gap: {miniMapGap}px; width: {Math.min(88, size * 8 + (size - 1) * miniMapGap)}px;"
								>
									{#each Array.from({ length: tiles }, (_, tile) => tile) as tile (tile)}
										{@const isMineCell = mineSet.has(tile)}
										{@const isPickedCell = picked.includes(tile)}
										{@const cellOrder = picked.indexOf(tile)}
										<span
											class={cn(
												'aspect-square rounded-[2px]',
												isPickedCell && !isMineCell && 'bg-primary',
												isPickedCell && isMineCell && tile === hitTile && 'bg-rose-500',
												!isPickedCell && isMineCell && 'ring-1 ring-rose-500/60 ring-inset',
												!isPickedCell && !isMineCell && 'bg-foreground/10',
												isPickedCell && !reduce && 'beui-minimap-cell'
											)}
											style={isPickedCell && !reduce ? `animation-delay: ${0.3 + cellOrder * 0.05}s;` : undefined}
										></span>
									{/each}
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>

	<div class="flex items-center gap-2">
		<!-- aria-disabled, not disabled: Start turns into this button, and a
			disabled button would drop the keyboard focus that pressed it. -->
		<Button
			bind:element={mainButtonEl}
			class="flex-1 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
			pressScale={0.96}
			aria-disabled={(phase === 'playing' && gems === 0) || undefined}
			onclick={() => (phase === 'playing' ? cashOut() : start())}
		>
			{phase === 'playing'
				? t('cashOut', { multiplier: formatMultiplierValue(multiplier) })
				: t(over ? 'playAgain' : 'start')}
		</Button>
		<!-- aria-label names the button; the tooltip shows the same label on hover
			and focus. -->
		<Tooltip content={soundTip} side="top">
			<Button
				variant="secondary"
				onclick={toggleSound}
				aria-label={t('sound')}
				aria-pressed={soundOn}
				pressScale={0.96}
				class={cn('w-10 px-0', soundOn ? 'text-foreground' : 'text-muted-foreground')}
			>
				<ActionSwapIcon value={soundOn ? 'on' : 'off'} animation="cascade" icon={soundOn ? volumeOnIcon : volumeOffIcon} class="size-4" />
			</Button>
		</Tooltip>
	</div>

	<p aria-live="polite" class="sr-only">{announcement}</p>
</section>

<style>
	.beui-odds-ring {
		transition: stroke-dashoffset 0.2s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.beui-tile-wave {
		animation: beui-tile-wave 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-gem-pop {
		animation: beui-gem-pop 0.35s cubic-bezier(0.34, 1.4, 0.64, 1);
	}
	.beui-mine-shake {
		animation: beui-mine-shake 0.3s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.beui-shockwave {
		animation: beui-shockwave 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-pick-order {
		animation: beui-ticket-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
	}
	.beui-icon-in {
		animation: beui-icon-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) var(--d, 0s) both;
	}
	.beui-icon-celebrate {
		animation: beui-icon-celebrate 0.35s cubic-bezier(0.16, 1, 0.3, 1) var(--d, 0s) both;
	}
	.beui-icon-fade {
		animation: beui-ticket-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-fade {
		animation: beui-ticket-fade 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-fade-out {
		animation: beui-ticket-fade-out 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-in {
		animation: beui-ticket-in 0.4s cubic-bezier(0.34, 1.3, 0.64, 1) both;
	}
	.beui-ticket-out {
		animation: beui-ticket-out 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-chunk {
		animation: beui-ticket-chunk 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-minimap-cell {
		animation: beui-minimap-cell 0.3s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	@keyframes beui-tile-wave {
		from {
			opacity: 0.5;
			transform: scale(0.94);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes beui-gem-pop {
		from {
			transform: scale(0.92);
		}
		60% {
			transform: scale(1.03);
		}
		to {
			transform: scale(1);
		}
	}
	@keyframes beui-mine-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-5px);
		}
		40% {
			transform: translateX(5px);
		}
		60% {
			transform: translateX(-3px);
		}
		80% {
			transform: translateX(3px);
		}
	}
	@keyframes beui-shockwave {
		from {
			transform: scale(1);
			opacity: 0.7;
		}
		to {
			transform: scale(1.7);
			opacity: 0;
		}
	}
	@keyframes beui-icon-in {
		from {
			opacity: 0;
			transform: scale(0.25);
			filter: blur(4px);
		}
		to {
			opacity: var(--end-o, 1);
			transform: scale(1);
			filter: blur(0);
		}
	}
	@keyframes beui-icon-celebrate {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.2);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes beui-ticket-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-ticket-fade-out {
		to {
			opacity: 0;
		}
	}
	@keyframes beui-ticket-in {
		from {
			opacity: 0;
			transform: translateY(16px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-ticket-out {
		to {
			opacity: 0;
			transform: translateY(8px) scale(0.98);
		}
	}
	@keyframes beui-ticket-chunk {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-minimap-cell {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
		60% {
			opacity: 1;
			transform: scale(1.15);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
</style>
