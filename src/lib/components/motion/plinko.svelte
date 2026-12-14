<script lang="ts" module>
	import { cubicBezier } from '../../easing';
	import { EASE_IN } from '../../ease';

	export type PlinkoValue = string | number;

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const plinkoMessages = {
		board: 'Plinko board',
		drop: 'Drop ball',
		pegFlash: 'Peg flash',
		sound: 'Sound',
		landed: 'Ball {ball} landed in slot {slot}: {value}'
	};
	export type PlinkoMessages = typeof plinkoMessages;

	export interface PlinkoProps {
		/** Rows of pegs when `slots` isn't passed. Default 12. */
		rows?: number;
		/**
		 * Slot values, left to right. Their count sets the board: n slots get
		 * n - 1 rows of pegs, so `rows` is ignored when this is passed. Without it
		 * the slots come from `plinkoSlots(rows)`. Fewer than 2 slots render nothing.
		 */
		slots?: PlinkoValue[];
		/** Called with the slot index and its value when a ball lands. */
		onLand?: (slot: number, value: PlinkoValue) => void;
		/** Balls allowed in flight at once. Default 12. */
		maxBalls?: number;
		/** Label of the drop button. Default "Drop ball". */
		dropLabel?: string;
		/** Flash each peg as the ball hits it (controlled via `bind:pegFlash`). Its button is hidden with reduced motion, where no pegs are hit. */
		pegFlash?: boolean;
		/** Initial peg flash state when uncontrolled. Default true. */
		defaultPegFlash?: boolean;
		/** Called when the peg flash button is toggled. */
		onPegFlashChange?: (pegFlash: boolean) => void;
		/** Tooltip and accessible name of the peg flash button. Default "Peg flash". */
		pegFlashLabel?: string;
		/** Click on every peg hit and landing (controlled via `bind:sound`). */
		sound?: boolean;
		/** Initial sound state when uncontrolled. Default false. */
		defaultSound?: boolean;
		/** Called when the sound button is toggled. */
		onSoundChange?: (sound: boolean) => void;
		/** Tooltip and accessible name of the sound button. Default "Sound". */
		soundLabel?: string;
		/** Accessible name for the board. Default "Plinko board". */
		'aria-label'?: string;
		/** Override built-in text for this instance. */
		labels?: Partial<PlinkoMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Board geometry in SVG units; the board scales to its container's width.
	const GAP = 32; // horizontal space between pegs
	const ROW = 30; // vertical space between peg rows
	const PEG = 3.5;
	const BALL = 7;
	const TOP = 48; // first peg row
	const SLOT = 34; // slot height

	// A ball falls between pegs under gravity and rises a little after each hit.
	// A drop speeds up (EASE_IN); RISE, its mirror, slows down like a hop and is
	// local because only a bounce needs it.
	const RISE = [0, 0.55, 0.45, 1] as const;
	const HOP_TIME = 0.09; // seconds rising after a peg
	const DROP_TIME = 0.16; // seconds falling to the next peg
	const HOP_HEIGHT = 7;
	// Landing tick playback rates: 0.55 in the centre slot, up to 0.95 at the edges.
	const LANDING_RATE = 0.55;
	const LANDING_SPREAD = 0.4;

	const easeInFn = cubicBezier(...EASE_IN);
	const riseFn = cubicBezier(...RISE);

	type Ball = {
		id: number;
		path: { x: number; y: number }[];
		times: number[];
		slot: number;
		duration: number;
		/** Id of the peg hit on each row, top to bottom. */
		pegs: string[];
		/** Row of the last peg hit, -1 before the first. */
		lastRow: number;
		/** Last rendered y, to catch the frame the ball turns back up off a peg. */
		y: number;
		/** Moving up on the last frame: still on the hop from the last peg. */
		rising: boolean;
		/** Set once the ball reaches its slot; its exit fade must not land again. */
		landed?: boolean;
	};

	let ballCounter = 0;

	/** Height of the ball's centre where it touches a peg on `row`. */
	const contactY = (row: number) => TOP + row * ROW - PEG - BALL;

	/** Random left/right steps from the top peg to a slot, as keyframes. */
	function planBall(rowCount: number, width: number): Omit<Ball, 'id' | 'lastRow' | 'y' | 'rising'> {
		const center = width / 2;
		const points = [{ x: center, y: BALL }]; // enters fully inside the board
		const steps: number[] = [0.22]; // first fall from the chute to the top peg
		const pegs: string[] = [];
		let k = 0; // rightward steps so far
		for (let row = 0; row < rowCount; row++) {
			const x = center + (k - row / 2) * GAP;
			pegs.push(`${row}-${k}`);
			points.push({ x, y: contactY(row) });
			const right = Math.random() < 0.5;
			points.push({ x: x + (right ? GAP / 4 : -GAP / 4), y: contactY(row) - HOP_HEIGHT });
			steps.push(HOP_TIME, DROP_TIME);
			if (right) k++;
		}
		// Come to rest just inside the slot's top edge, clear of its label.
		const slotY = TOP + rowCount * ROW - BALL + 3;
		points.push({ x: center + (k - rowCount / 2) * GAP, y: slotY });
		const duration = steps.reduce((sum, step) => sum + step, 0);
		const times = [0];
		for (const step of steps) times.push(times[times.length - 1] + step / duration);
		return { path: points, times, slot: k, duration, pegs };
	}

	/** Sample a ball's planned path at normalized time, with the React keyframe eases. */
	function sampleBall(ball: Ball, progress: number) {
		const p = Math.min(1, Math.max(0, progress));
		let seg = ball.times.length - 2;
		for (let i = 0; i < ball.times.length - 1; i++) {
			if (p >= ball.times[i] && p <= ball.times[i + 1]) {
				seg = i;
				break;
			}
		}
		const span = ball.times[seg + 1] - ball.times[seg] || 1;
		const local = (p - ball.times[seg]) / span;
		const from = ball.path[seg] ?? { x: 0, y: 0 };
		const to = ball.path[seg + 1] ?? from;
		const x = from.x + (to.x - from.x) * local;
		// Fall into the first peg, then hop up and fall down per row.
		const yEase = seg % 2 === 1 ? riseFn : easeInFn;
		const y = from.y + (to.y - from.y) * yEase(local);
		return { x, y };
	}

	/**
	 * Slot values for a board of `rows`: `center` in the middle, growing evenly
	 * (geometrically) to `edge` at both ends, where landing is rarest. Rounded to
	 * readable numbers: 12 rows give 100, 50, 20, 10, 5, 2, 1, 2, 5, 10, 20, 50, 100.
	 * Values from 1 to 10 round to whole numbers, the rest to one significant
	 * figure, so fractional curves work: 8 rows with `center: 0.5, edge: 10`
	 * give 10, 5, 2, 1, 0.5, 1, 2, 5, 10.
	 * `rows` is rounded to at least 1, `center` raised to at least 0.01 and
	 * `edge` to at least `center`.
	 */
	export function plinkoSlots(
		rowCount: number,
		options: { center?: number; edge?: number } = {}
	): number[] {
		const rows = Math.max(1, Math.round(rowCount) || 1);
		// Any positive center works; zero or below would divide by zero.
		const center = Math.max(0.01, options.center ?? 1);
		const edge = Math.max(center, options.edge ?? 100);
		const half = rows / 2;
		return Array.from({ length: rows + 1 }, (_, slot) => {
			const value = center * (edge / center) ** (Math.abs(slot - half) / half);
			if (value >= 1 && value < 10) return Math.round(value);
			// One significant figure: 46 reads as 50, 315 as 300, 0.46 as 0.5.
			return Number(value.toPrecision(1));
		});
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { Volume2, VolumeX, Zap, ZapOff } from 'lucide-svelte';
	import ActionSwapIcon from './action-swap/action-swap-icon.svelte';
	import Button from './button/button-base.svelte';
	import Tooltip from './tooltip/tooltip.svelte';
	import { createTickPlayer } from '../../tick-sound';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		rows: rowsProp = 12,
		slots,
		onLand,
		maxBalls = 12,
		dropLabel,
		pegFlash: pegFlashProp = $bindable(),
		defaultPegFlash = true,
		onPegFlashChange,
		pegFlashLabel,
		sound: soundProp = $bindable(),
		defaultSound = false,
		onSoundChange,
		soundLabel,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: PlinkoProps = $props();

	const t = useMessages('plinko', plinkoMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	let balls = $state<Ball[]>([]);
	let announcement = $state('');
	// The last slot hit stays marked after its flash fades.
	let lastSlot = $state<number | null>(null);
	let internalSound = $state(untrack(() => defaultSound));
	const soundOn = $derived(soundProp ?? internalSound);
	let internalFlash = $state(untrack(() => defaultPegFlash));
	const flashOn = $derived(pegFlashProp ?? internalFlash);
	// Peg flashes and slot pulses, keyed by a run counter so each hit remounts its overlay.
	let pegFlashRuns = $state<Record<string, number>>({});
	let slotFlashRuns = $state<Record<number, number>>({});
	// Rendered ball positions, advanced by the shared rAF clock.
	let ballPositions = $state<Record<number, { x: number; y: number; opacity: number; scale: number }>>({});
	const ballStarts = new Map<number, number>();

	// Landings are numbered so a second ball in the same slot still changes
	// the live region's text and is announced again.
	let landings = 0;
	// Each player cuts its own previous tick, so landings get their own player:
	// another ball's peg click would otherwise cut the longer landing thunk.
	let players: Record<'peg' | 'landing', ReturnType<typeof createTickPlayer>> | null = null;
	const getPlayers = () => {
		if (!players) players = { peg: createTickPlayer(), landing: createTickPlayer() };
		return players;
	};
	$effect(() => {
		return () => {
			players?.peg.dispose();
			players?.landing.dispose();
			players = null;
		};
	});

	function togglePegFlash() {
		const next = !flashOn;
		if (pegFlashProp === undefined) internalFlash = next;
		else pegFlashProp = next;
		onPegFlashChange?.(next);
	}

	function toggleSound() {
		const next = !soundOn;
		// Unlock audio inside the click, where browsers allow it.
		if (next) getPlayers().peg.prepare();
		if (soundProp === undefined) internalSound = next;
		else soundProp = next;
		onSoundChange?.(next);
	}

	const values = $derived(slots ?? plinkoSlots(rowsProp));
	const rowCount = $derived(values.length - 1);
	const invalid = $derived(values.length < 2);

	// A new board size makes every ball in flight point at pegs that moved, so
	// drop them when the row count changes.
	let prevRows = untrack(() => rowCount);
	$effect(() => {
		void rowCount;
		untrack(() => {
			if (prevRows === rowCount) return;
			prevRows = rowCount;
			balls = [];
			ballPositions = {};
			ballStarts.clear();
			lastSlot = null;
		});
	});

	const width = $derived((rowCount + 2) * GAP);
	const height = $derived(TOP + rowCount * ROW + SLOT);
	// Each row runs one peg past the ball's reach on both sides, so the board
	// reads as a triangle that widens down to the slots.
	const pegs = $derived(
		Array.from({ length: Math.max(0, rowCount) }, (_, row) =>
			Array.from({ length: row + 3 }, (_, i) => ({
				id: `${row}-${i - 1}`,
				x: width / 2 + (i - 1 - row / 2) * GAP,
				y: TOP + row * ROW
			}))
		).flat()
	);

	function land(slot: number) {
		const slotValue = values[slot];
		if (slotValue === undefined) return;
		slotFlashRuns = { ...slotFlashRuns, [slot]: (slotFlashRuns[slot] ?? 0) + 1 };
		// A lower thunk than a peg hit marks the landing. It brightens toward
		// the edges, where landing is rarest, so a good drop is heard.
		if (soundOn) {
			const edgeRatio = rowCount > 0 ? Math.abs(slot - rowCount / 2) / (rowCount / 2) : 0;
			getPlayers().landing.play(LANDING_RATE + LANDING_SPREAD * edgeRatio);
		}
		lastSlot = slot;
		landings += 1;
		announcement = t('landed', { ball: landings, slot: slot + 1, value: slotValue });
		onLand?.(slot, slotValue);
	}

	// Flash and click a peg on the frame the ball turns back up off it. Reading
	// the ball's own frames keeps both on its clock: a background tab pauses
	// them together.
	function hitPegs(ball: Ball, y: number) {
		const rising = y < ball.y;
		// The row comes from where the ball turned, not from counting turns, so
		// a slow frame that skips a whole hop misses only that peg. Both frames
		// sit within a hop height above the contact, which rounds to its row.
		const row = Math.round((Math.max(ball.y, y) - contactY(0)) / ROW);
		if (rising && !ball.rising && row > ball.lastRow && row < ball.pegs.length) {
			ball.lastRow = row;
			const peg = ball.pegs[row];
			if (flashOn) {
				pegFlashRuns = { ...pegFlashRuns, [peg]: (pegFlashRuns[peg] ?? 0) + 1 };
			}
			if (soundOn) getPlayers().peg.play();
		}
		ball.y = y;
		ball.rising = rising;
	}

	const full = $derived(balls.length >= maxBalls);

	// One rAF clock advances every ball in flight; it cleans up with the last one.
	$effect(() => {
		if (balls.length === 0) return;
		let raf = 0;
		const step = () => {
			raf = requestAnimationFrame(step);
			const now = performance.now();
			const current = untrack(() => balls);
			const done: Ball[] = [];
			const nextPositions: Record<number, { x: number; y: number; opacity: number; scale: number }> = {};
			for (const ball of current) {
				const startedAt = ballStarts.get(ball.id) ?? now;
				ballStarts.set(ball.id, startedAt);
				const elapsedSec = (now - startedAt) / 1000;
				const progress = ball.duration > 0 ? elapsedSec / ball.duration : 1;
				const pos = sampleBall(ball, progress);
				hitPegs(ball, pos.y);
				const entry = Math.min(1, elapsedSec / 0.15);
				nextPositions[ball.id] = {
					x: pos.x,
					y: pos.y,
					opacity: entry,
					scale: 0.9 + 0.1 * entry
				};
				if (progress >= 1 && !ball.landed) done.push(ball);
			}
			ballPositions = nextPositions;
			if (done.length > 0) {
				for (const ball of done) {
					ball.landed = true;
					ballStarts.delete(ball.id);
					land(ball.slot);
				}
				balls = balls.filter((other) => !done.includes(other));
			}
			if (untrack(() => balls.length) === 0) cancelAnimationFrame(raf);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});

	function drop() {
		if (full) return;
		const planned = planBall(rowCount, width);
		const ball: Ball = { id: ballCounter++, lastRow: -1, y: 0, rising: false, ...planned };
		if (soundOn) getPlayers().peg.prepare();
		if (reduce) {
			land(ball.slot);
			return;
		}
		ballStarts.set(ball.id, performance.now());
		balls = [...balls, ball];
	}
</script>

{#snippet flashTip()}
	{pegFlashLabel ?? t('pegFlash')}
{/snippet}

{#snippet soundTip()}
	{soundLabel ?? t('sound')}
{/snippet}

{#snippet zapIcon()}
	<Zap aria-hidden="true" class="size-4" />
{/snippet}

{#snippet zapOffIcon()}
	<ZapOff aria-hidden="true" class="size-4" />
{/snippet}

{#snippet volumeIcon()}
	<Volume2 aria-hidden="true" class="size-4" />
{/snippet}

{#snippet volumeXIcon()}
	<VolumeX aria-hidden="true" class="size-4" />
{/snippet}

{#snippet toggleButton(isOn: boolean, tip: Snippet, onIcon: Snippet, offIcon: Snippet, onToggle: () => void, labelText: string)}
	<!-- Full strength when on, muted when off: the slash alone is a thin cue. -->
	<Tooltip content={tip} side="top">
		<Button
			variant="secondary"
			onclick={onToggle}
			aria-label={labelText}
			aria-pressed={isOn}
			pressScale={0.96}
			class={cn('w-10 px-0', isOn ? 'text-foreground' : 'text-muted-foreground')}
		>
			<ActionSwapIcon value={isOn ? 'on' : 'off'} animation="cascade" icon={isOn ? onIcon : offIcon} class="size-4" />
		</Button>
	</Tooltip>
{/snippet}

{#if !invalid}
	<section aria-label={ariaLabel ?? t('board')} class={cn('flex w-full flex-col items-center gap-4', className)}>
		<svg
			viewBox="0 0 {width} {height}"
			style="max-width: {width * 1.4}px;"
			class="w-full"
			aria-hidden="true"
		>
			{#each pegs as peg (peg.id)}
				<circle cx={peg.x} cy={peg.y} r={PEG} class="fill-foreground opacity-40" />
				{#if (pegFlashRuns[peg.id] ?? 0) > 0}
					{#key pegFlashRuns[peg.id]}
						<circle
							cx={peg.x}
							cy={peg.y}
							r={PEG}
							class="beui-peg-flash fill-foreground"
							style="transform-box: fill-box; transform-origin: center;"
						/>
					{/key}
				{/if}
			{/each}

			{#each values as label, slot (slot)}
				{@const slotX = width / 2 + (slot - rowCount / 2) * GAP - GAP / 2}
				{@const slotY = TOP + rowCount * ROW}
				<g>
					<rect
						x={slotX + 2}
						y={slotY}
						width={GAP - 4}
						height={SLOT - 4}
						rx="6"
						class={slot === lastSlot ? 'fill-primary/20' : 'fill-muted'}
					/>
					{#if (slotFlashRuns[slot] ?? 0) > 0}
						{#key slotFlashRuns[slot]}
							<rect x={slotX + 2} y={slotY} width={GAP - 4} height={SLOT - 4} rx="6" class="beui-slot-flash fill-primary" />
						{/key}
					{/if}
					<text
						x={slotX + GAP / 2}
						y={slotY + (SLOT - 4) / 2}
						text-anchor="middle"
						dominant-baseline="central"
						font-size={Math.min(9, (GAP - 8) / (String(label).length * 0.6))}
						class="fill-foreground font-medium tabular-nums"
					>
						{label}
					</text>
				</g>
			{/each}

			{#each balls as ball (ball.id)}
				{@const pos = ballPositions[ball.id] ?? {
					x: ball.path[0]?.x ?? 0,
					y: ball.path[0]?.y ?? 0,
					opacity: 0,
					scale: 0.9
				}}
				<circle
					r={BALL}
					cx="0"
					cy="0"
					class="fill-primary"
					style="transform: translate({pos.x}px, {pos.y}px) scale({pos.scale}); opacity: {pos.opacity}; transform-box: fill-box; transform-origin: center;"
				/>
			{/each}
		</svg>

		<div class="flex items-center gap-2">
			<!-- aria-disabled, not disabled: a disabled button drops keyboard focus. -->
			<Button
				onclick={drop}
				aria-disabled={full || undefined}
				pressScale={0.96}
				class="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
			>
				{dropLabel ?? t('drop')}
			</Button>
			<!-- With reduced motion balls land at once and hit no pegs. -->
			{#if !reduce}
				{@render toggleButton(
					flashOn,
					flashTip,
					zapIcon,
					zapOffIcon,
					togglePegFlash,
					pegFlashLabel ?? t('pegFlash')
				)}
			{/if}
			{@render toggleButton(soundOn, soundTip, volumeIcon, volumeXIcon, toggleSound, soundLabel ?? t('sound'))}
		</div>
		<p aria-live="polite" class="sr-only">{announcement}</p>
	</section>
{/if}

<style>
	.beui-peg-flash {
		animation: beui-peg-flash 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-slot-flash {
		animation: beui-slot-flash 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-peg-flash {
		0% {
			opacity: 0.4;
			transform: scale(1);
		}
		30% {
			opacity: 1;
			transform: scale(1.8);
		}
		100% {
			opacity: 0.4;
			transform: scale(1);
		}
	}
	@keyframes beui-slot-flash {
		from {
			opacity: 0.9;
		}
		to {
			opacity: 0;
		}
	}
</style>
