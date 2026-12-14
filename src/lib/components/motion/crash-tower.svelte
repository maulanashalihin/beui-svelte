<script lang="ts" module>
	import { GROWTH } from './crash/use-crash-game.svelte';
	import { MINI } from './crash/crash-parts.svelte';
	import type { CrashMiniatureProps } from './crash/crash-parts.svelte';
	import type { CrashProps, CrashReveal } from './crash/use-crash-game.svelte';

	export type { CrashProps, CrashReveal };
	export { crashPoint } from './crash/use-crash-game.svelte';
	export { formatMultiplier } from './casino/game-parts.svelte';

	// One block per +8% on the multiplier, so block k lands at exactly 1.08^k:
	// one every 0.64s, while the readout keeps accelerating.
	const STEP = 1.08;
	const PER_SECOND = GROWTH / Math.log(STEP);
	// Block geometry in px. The baseline is the slab's top, measured from the stage bottom.
	const BLOCK_H = 13;
	const PITCH = 16;
	const BASE = 28;
	// The stage is 10:7, so its height scales with width (up to about 297px, under 200px on narrow cards).
	// The camera follow threshold comes from the measured height, keeping the top
	// block 24px under the stage edge. Before measuring it assumes the smallest
	// stage, so the server render never pokes out of the top.
	const TOP_ROOM = 24;
	const MIN_STAGE_H = 200;
	const followFor = (stageH: number) => Math.max(4, Math.floor((stageH - BASE - TOP_ROOM - BLOCK_H) / PITCH));
	// Sway grows with height up to this many degrees.
	const MAX_SWAY = 4;
	const SWAY_RATE = 2.2;

	// Slightly varied widths and alternating offsets, fixed per index, so it reads as hand-stacked.
	const blockWidth = (k: number) => 60 + ((k * 7) % 4) * 4;
	const blockOffset = (k: number) => (k % 2 ? 1 : -1) * (2 + ((k * 5) % 3));
	// A fixed jagged crack per block, 2 or 3 segments, in a 100x13 box stretched to the block.
	const crackPath = (k: number) => {
		const x = 18 + ((k * 29) % 60);
		const lean = k % 2 ? 6 : -6;
		return k % 3
			? `M${x},0L${x + lean},6L${x - lean / 2},13`
			: `M${x},0L${x + lean},4L${x - lean},9L${x + lean / 2},13`;
	};
	// The top surface of the block on top when the multiplier reaches m, in px over the baseline.
	const blockOf = (m: number) => Math.floor(Math.log(m) / Math.log(STEP) + 1e-9);
	// The block on top at a time into the flight.
	const blockAtTime = (t: number) => Math.floor(t * PER_SECOND + 1e-9);
	const markRise = (m: number, cam: number) => (blockOf(m) - cam) * PITCH + BLOCK_H;

	const MINI_ROWS = 10;
</script>

<script lang="ts">
	import { useCrashGame } from './crash/use-crash-game.svelte';
	import CrashShell from './crash/crash-shell.svelte';
	import { formatShort as formatShortTower, PRIMARY_TEXT as PRIMARY_TEXT_TOWER } from './casino/game-parts.svelte';
	import { clamp01 as clamp01Tower } from './crash/crash-parts.svelte';
	import { cn } from '../../utils';

	let {
		autoCashOut: autoCashOutProp = $bindable(),
		defaultAutoCashOut = null,
		onAutoCashOutChange,
		getCrashPoint,
		crashAt,
		onStart,
		onCashOut,
		onCrash,
		sound: soundProp = $bindable(),
		defaultSound = false,
		onSoundChange,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: CrashProps = $props();

	const game = useCrashGame({
		getAutoCashOut: () => autoCashOutProp,
		getDefaultAutoCashOut: () => defaultAutoCashOut,
		setAutoCashOut: (v) => (autoCashOutProp = v),
		getOnAutoCashOutChange: () => onAutoCashOutChange,
		getCrashPoint: () => getCrashPoint,
		getCrashAt: () => crashAt,
		getOnStart: () => onStart,
		getOnCashOut: () => onCashOut,
		getOnCrash: () => onCrash,
		getSound: () => soundProp,
		getDefaultSound: () => defaultSound,
		setSound: (v) => (soundProp = v),
		getOnSoundChange: () => onSoundChange,
		getLabels: () => labels
	});

	let stageEl = $state<HTMLDivElement | null>(null);
	let stageH = $state(MIN_STAGE_H);
	$effect(() => {
		const node = stageEl;
		if (!node) return;
		const measure = () => {
			const h = node.clientHeight;
			if (h > 0) stageH = h;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});
	const follow = $derived(followFor(stageH));

	const tValue = $derived(game.t);
	const bValue = $derived(tValue * PER_SECOND);
	const topBlock = $derived(Math.floor(bValue + 1e-9));
	// Continuous, so the stack sinks smoothly between landings.
	const cam = $derived(Math.max(0, bValue - follow));
	// Blocks below this are past the stage bottom.
	const lowest = $derived(Math.max(0, Math.floor(cam) - 3));
	// Cracks need some height first, then spread up from the base.
	const strain = $derived(clamp01Tower((bValue - 8) / 12));

	const swayAmp = $derived(game.reduce ? 0 : Math.min(MAX_SWAY, bValue * 0.22));
	const swayPhase = $derived(tValue * SWAY_RATE);
	const swayAngle = $derived(
		swayAmp * (0.8 * Math.sin(swayPhase) + 0.2 * Math.sin(swayPhase * 1.7 + 1))
	);
	// The upper blocks lag the sway a little, so the tower bends rather than pivots.
	const swayBend = $derived(swayAmp * 1.5 * Math.sin(swayPhase - 0.9));

	// From the cash-out time, not the value: the value is floored to two
	// decimals and can fall just below the block that was on top.
	const cashBlock = $derived(game.cashedT === null ? null : blockAtTime(game.cashedT));
	// A mark's line sits on top of its block, so the labels of that block and
	// the next would print over the mark's own.
	const markedBlocks = $derived([game.ghost, game.target].flatMap((m) => (m === null ? [] : [blockOf(m)])));
	// The crash breaks the top few blocks off, tipping the way the tower leans.
	const breakBlock = $derived(Math.max(0, topBlock - 4 - (game.round % 3)));
	const fallDir = $derived(swayAngle < 0 ? -1 : 1);

	const blocks = $derived(Array.from({ length: topBlock - lowest + 1 }, (_, i) => lowest + i));
	// Marks above the view pin to the top edge with a caret, so a far target stays readable.
	const ceiling = $derived(stageH - BASE - 10);
	const showGhostMark = $derived(
		game.ghost !== null &&
			(game.target === null ||
				Math.abs(Math.min(markRise(game.ghost, cam), ceiling) - Math.min(markRise(game.target, cam), ceiling)) >=
					12)
	);
</script>

{#snippet heightMark(rise: number, labelText: string, markClass: string)}
	{@const pinned = rise > ceiling}
	<div
		class={cn('beui-mark-in absolute right-3 left-[calc(72%-3.5rem)] border-t border-dashed', markClass)}
		style="bottom: {BASE}px; transform: translateY({-Math.min(rise, ceiling)}px);"
	>
		<span class="absolute right-0 bottom-0.5 text-[11px] leading-none font-medium tabular-nums">
			{pinned ? '↑ ' : ''}{labelText}
		</span>
	</div>
{/snippet}

{#snippet miniTower(props: CrashMiniatureProps)}
	{@const blocksTotal = blockOf(props.crash) + 1}
	{@const perRow = Math.ceil(blocksTotal / MINI_ROWS)}
	{@const rows = Math.ceil(blocksTotal / perRow)}
	{@const rowOfBlock = (block: number) => Math.min(rows - 1, Math.floor(block / perRow))}
	{@const cashRow = props.cashedT === null ? null : rowOfBlock(blockAtTime(props.cashedT))}
	{@const fallen = rows > 1 ? Math.min(3, rows - 1) : 0}
	{@const baseY = MINI.height - 4}
	{@const rowY = (r: number) => baseY - 4 * (r + 1)}
	{@const centerX = 40}
	<!-- Rows land over at most 0.5s however tall the tower got. -->
	{@const rowStep = Math.min(0.05, 0.5 / rows)}
	{@const built = props.reduce ? 0 : 0.3 + rows * rowStep}
	{@const lostMini = props.cashed === null}
	<svg
		aria-hidden="true"
		viewBox="0 0 {MINI.width} {MINI.height}"
		width={MINI.width}
		height={MINI.height}
		class="shrink-0 overflow-visible"
	>
		<rect x={centerX - 16} y={baseY} width="32" height="2" rx="1" class="fill-foreground/30" />
		{#if props.target !== null}
			{@const targetRowY = Math.max(
				2,
				Math.min(rowY(Math.floor(blockOf(props.target) / perRow)), rowY(rows - 1) - 3)
			)}
			<!-- A missed target sits above the top row even when it falls in that
				row's blocks, and one far above the tower pins to the top edge. -->
			<line x1="6" x2={MINI.width - 6} y1={targetRowY} y2={targetRowY} stroke-dasharray="2 3" class="stroke-muted-foreground/60" />
		{/if}
		{#each Array.from({ length: rows }, (_, r) => r) as r (r)}
			{@const rowW = (blockWidth(r) / 72) * 28}
			{@const rowX = centerX + blockOffset(r) * 0.4 - rowW / 2}
			{@const topples = r >= rows - fallen}
			<!-- Fallen rows land in a pile beside the tower: the lowest falls
				first and lies at the bottom. -->
			{@const pileIndex = r - (rows - fallen)}
			{@const isCashRow = r === cashRow}
			<g>
				<g
					class={cn(
						topples && !props.reduce ? 'beui-mini-row-topple' : !props.reduce ? 'beui-mini-row-land' : 'beui-mini-row-instant',
						props.reduce && 'beui-mini-row-instant'
					)}
					style="--delay: {props.reduce ? 0 : 0.3 + r * rowStep}s; --from-y: -4px; --to-y: {baseY - 3 - pileIndex * 3.5 - rowY(r)}px; --to-x: {33 + pileIndex * 2}px; --rot: {pileIndex % 2 ? -3 : 4}deg; transform-box: fill-box; transform-origin: center;"
				>
					<rect
						x={rowX}
						y={rowY(r)}
						width={rowW}
						height="3"
						rx="1"
						<!-- Your cash-out row stays blue even when it is among the rows
							that topple, as it does on the big tower. -->
						class={cn(
							isCashRow
								? 'fill-primary'
								: topples
									? lostMini
										? 'fill-rose-500'
										: 'fill-muted-foreground/60'
									: 'fill-foreground/25'
						)}
					/>
					{#if isCashRow}
						<!-- Inside the row's group, so the pennant falls with it. -->
						<path
							d={`M${rowX - 1},${rowY(r) + 1.5}l-6,-3v6z`}
							class={cn('fill-primary', !props.reduce && 'beui-mini-pennant')}
							style="transform-box: fill-box; transform-origin: right center; {!props.reduce ? `animation-delay: ${built}s;` : ''}"
						/>
					{/if}
				</g>
			</g>
		{/each}
	</svg>
{/snippet}

<!--
	A crash game drawn as a tower: a block stacks on at every +8% and the tower
	sways harder the taller it gets, until the crash topples it. Cash out before
	it does; your block keeps a flag as the tower carries on without you.
-->
<CrashShell game={game} aria-label={ariaLabel ?? game.text('region')} class={className} miniature={miniTower}>
	<div bind:this={stageEl} aria-hidden="true" class="absolute inset-0 overflow-hidden">
		<!-- Ground and slab sink with the camera but never sway. -->
		<div
			class="absolute inset-x-0 bottom-0"
			style="height: {BASE}px; transform: translateY({(cam * PITCH).toFixed(2)}px);"
		>
			<div class="absolute inset-x-0 top-2 border-t border-border"></div>
			<div class="absolute top-0 left-[72%] h-2 w-28 -translate-x-1/2 rounded-[3px] bg-foreground/20"></div>
		</div>

		{#if showGhostMark && game.ghost !== null}
			{@render heightMark(
				markRise(game.ghost, cam),
				game.text('lastMark', { multiplier: formatShortTower(game.ghost) }),
				'border-muted-foreground/30 text-muted-foreground'
			)}
		{/if}
		{#if game.target !== null}
			{@render heightMark(
				markRise(game.target, cam),
				game.text('targetMarkTower', { multiplier: formatShortTower(game.target) }),
				cn('border-primary/70', PRIMARY_TEXT_TOWER)
			)}
		{/if}

		<!-- A zero-size anchor on the baseline, so the sway pivots there. -->
		<div
			class="absolute left-[72%]"
			style="bottom: {BASE}px; transform: rotate({swayAngle.toFixed(3)}deg);"
		>
			{#each blocks as k (`${game.round}-${k}`)}
				{@const rise = k - cam}
				{@const liftRatio = rise / follow}
				{@const wBlock = blockWidth(k)}
				{@const xBlock = blockOffset(k) + swayBend * liftRatio * liftRatio - wBlock / 2}
				{@const yBlock = -rise * PITCH - BLOCK_H}
				{@const isFalling = game.crashed && k >= breakBlock}
				{@const fallIndex = k - breakBlock}
				{@const load = clamp01Tower((topBlock - k - 4) / 10) * strain}
				<div
					class="absolute top-0 left-0"
					style="width: {wBlock}px; height: {BLOCK_H}px; transform: translate({xBlock.toFixed(2)}px,{yBlock.toFixed(2)}px);"
				>
					<div
						class={cn(
							'relative size-full rounded-[4px] transition-colors duration-150',
							k === cashBlock
								? 'bg-primary'
								: isFalling
									? game.lost
										? 'bg-rose-500'
										: 'bg-muted-foreground/40'
									: k % 2
										? 'bg-foreground/15'
										: 'bg-foreground/10',
							!isFalling && game.round > 0 && !game.skipping
								? game.reduce
									? 'beui-block-fade'
									: 'beui-block-land'
								: isFalling && !game.reduce
									? 'beui-block-fall'
									: isFalling
										? 'opacity-35'
										: undefined
						)}
						style="--dx: {fallDir * (20 + fallIndex * 12)}px; --dy: {160 + fallIndex * 6}px; --rot: {fallDir * (50 + fallIndex * 18 + (k % 3) * 12)}deg; --fall-delay: {(topBlock - k) * 0.025}s;"
					>
						{#if load > 0}
							<!-- The load on this block, read straight from the height: no motion of its own. -->
							<svg
								aria-hidden="true"
								viewBox="0 0 100 13"
								preserveAspectRatio="none"
								class="absolute inset-0 size-full"
								style="opacity: {load};"
							>
								<path
									d={crackPath(k)}
									fill="none"
									stroke-width="1"
									vector-effect="non-scaling-stroke"
									stroke-linejoin="round"
									class="stroke-foreground/35"
								/>
							</svg>
						{/if}
						{#if k > 0 && k % 5 === 0 && !markedBlocks.some((g) => k === g || k === g + 1)}
							<span
								class={cn(
									'absolute top-1/2 left-full -translate-y-1/2 text-[11px] leading-none text-muted-foreground tabular-nums',
									k === cashBlock ? 'ml-6' : 'ml-2'
								)}
							>
								{formatShortTower(STEP ** k)}
							</span>
						{/if}
						{#if k === cashBlock}
							<!-- Where you bailed: a pennant off your block's right side, clear of the blocks above. -->
							{#key game.round}
								<span
									class={cn(
										'absolute top-1/2 left-full ml-0.5 h-2.5 w-3.5 origin-left -translate-y-1/2 bg-primary [clip-path:polygon(0_0,0_100%,100%_50%)]',
										game.reduce ? 'beui-tick-in' : 'beui-flag-pop'
									)}
								></span>
							{/key}
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
</CrashShell>

<style>
	.beui-mark-in {
		animation: beui-mark-in 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-tick-in {
		animation: beui-tick-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-flag-pop {
		animation: beui-flag-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-block-land {
		animation: beui-block-land 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	.beui-block-fade {
		animation: beui-tick-in 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-block-fall {
		animation: beui-block-fall 0.6s cubic-bezier(0.55, 0, 1, 0.45) var(--fall-delay, 0s) both;
	}
	.beui-mini-row-land {
		opacity: 0;
		animation: beui-mini-row-land 0.3s cubic-bezier(0.34, 1.4, 0.64, 1) var(--delay, 0s) both;
	}
	.beui-mini-row-topple {
		opacity: 0;
		animation: beui-mini-row-topple 0.75s cubic-bezier(0.55, 0, 1, 0.45) var(--delay, 0s) both;
	}
	.beui-mini-row-instant {
		opacity: 1;
	}
	.beui-mini-pennant {
		opacity: 0;
		animation: beui-flag-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-mark-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-tick-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-flag-pop {
		from {
			opacity: 0;
			transform: translateY(-50%) scale(0.25);
		}
		to {
			opacity: 1;
			transform: translateY(-50%) scale(1);
		}
	}
	/* The pennant is a span with a -translate-y-1/2 utility; the keyframes above carry that translate. */
	@keyframes beui-block-land {
		from {
			opacity: 0;
			transform: translateY(-24px);
		}
		60% {
			opacity: 1;
			transform: translateY(2px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-block-fall {
		0% {
			opacity: 1;
			transform: none;
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(var(--rot, 0deg));
		}
	}
	@keyframes beui-mini-row-land {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
		60% {
			opacity: 1;
			transform: translateY(1px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-mini-row-topple {
		0% {
			opacity: 0;
			transform: translate(0, -4px) rotate(0deg);
		}
		40% {
			opacity: 1;
			transform: translate(0, 0) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: translate(0, 0) rotate(0deg);
		}
		100% {
			opacity: 0.7;
			transform: translate(var(--to-x, 0px), var(--to-y, 0px)) rotate(var(--rot, 0deg));
		}
	}
</style>
