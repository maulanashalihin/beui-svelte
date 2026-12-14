<script lang="ts" module>
	import type { CrashMiniatureProps } from './crash/crash-parts.svelte';
	import { MINI, STAGE_LABEL, STAGE_W } from './crash/crash-parts.svelte';
	import type { CrashProps, CrashReveal } from './crash/use-crash-game.svelte';

	export type { CrashProps, CrashReveal };
	export { crashPoint } from './crash/use-crash-game.svelte';
	export { formatMultiplier } from './casino/game-parts.svelte';

	// Graph geometry in SVG units, matching the shell's 10:7 stage.
	const W = STAGE_W;
	const H = 280;
	// The y labels sit in the right pad; the left pad clears the parked plane's tail.
	const PAD = { left: 18, right: 40, top: 20, bottom: 24 };
	// The axes start at 8s and 2.2×, then grow so the head stays near 82% across
	// and 72% up, which keeps them continuous with no rescale jumps.
	const X_MIN = 8;
	// 2.2×, not lower: while the axes are fixed the head must stay under the
	// readout's corner (top 40%, left 45%) even on a narrow stage.
	const Y_MIN = 2.2;
	const HEAD_X = 0.82;
	const HEAD_Y = 0.72;

	// The crashed plane tumbles and drops out of the sky, accelerating (0.6s, EASE_IN).
	// Paper shreds thrown out by the crash, spread round the head and pulled
	// down a little, as if by gravity. Fixed, so every crash is the same shape.
	const SHREDS = Array.from({ length: 7 }, (_, i) => {
		const angle = ((-160 + i * 50 + (i % 2) * 14) * Math.PI) / 180;
		const reach = 20 + (i % 3) * 8;
		return {
			id: i,
			x: Math.cos(angle) * reach,
			y: Math.sin(angle) * reach + 12,
			spin: (i % 2 ? 1 : -1) * (140 + i * 30)
		};
	});

	// Speed field points, scattered over the plot by fixed strides.
	const PLOT_H = H - PAD.top - PAD.bottom;
	const FAR = Array.from({ length: 22 }, (_, i) => ({
		id: i,
		x: (i * 97.3) % W,
		y: PAD.top + ((i * 53.7) % PLOT_H)
	}));
	const NEAR = Array.from({ length: 9 }, (_, i) => ({
		id: i,
		x: (i * 151.9) % W,
		y: PAD.top + 8 + ((i * 71.3) % (PLOT_H - 16))
	}));
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { GROWTH, growth, timeAt, useCrashGame } from './crash/use-crash-game.svelte';
	import CrashShell from './crash/crash-shell.svelte';
	import Parachute from './crash/parachute.svelte';
	import { formatShort as formatShortValue, PRIMARY_TEXT } from './casino/game-parts.svelte';
	import { niceAtLeast, wrap } from './crash/crash-parts.svelte';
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

	const fillId = untrack(() => `crash-fill-${Math.random().toString(36).slice(2, 10)}`);

	const tValue = $derived(game.t);
	const mValue = $derived(growth(tValue));
	const xMax = $derived(Math.max(X_MIN, tValue / HEAD_X));
	const yMax = $derived(Math.max(Y_MIN, 1 + (mValue - 1) / HEAD_Y));
	const xOf = (seconds: number) => PAD.left + (seconds / xMax) * (W - PAD.left - PAD.right);
	const yOf = (value: number) =>
		H - PAD.bottom - ((value - 1) / (yMax - 1)) * (H - PAD.top - PAD.bottom);
	const baseY = $derived(yOf(1));

	// Sampled densely enough that the bend reads as smooth at any scale.
	function samplePath(from: number, to: number) {
		let d = '';
		for (let i = 0; i <= 48; i++) {
			const s = from + ((to - from) * i) / 48;
			d += `${i === 0 ? 'M' : 'L'}${xOf(s).toFixed(2)},${yOf(growth(s)).toFixed(2)}`;
		}
		return d;
	}
	const cashT = $derived(game.cashed === null ? null : timeAt(game.cashed));
	const flown = $derived(cashT === null ? tValue : Math.min(tValue, cashT));
	const linePath = $derived(samplePath(0, flown));
	const areaPath = $derived(`${linePath}L${xOf(flown).toFixed(2)},${baseY}L${xOf(0)},${baseY}Z`);
	const lostRound = $derived(game.crashed && game.cashed === null);
	const missedPath = $derived(
		cashT !== null && tValue > cashT && !game.crashed ? samplePath(cashT, tValue) : null
	);

	const yTicks = $derived.by(() => {
		const yStep = niceAtLeast((yMax - 1) / 4);
		// 1× plus round multiples of the step (500×, 1K×, not 501×), skipping one
		// too close to the baseline. The epsilon keeps 0.8 / 0.2 from flooring to 3.
		const ticks = [1];
		for (let k = Math.ceil(1 / yStep + 1e-9); k * yStep <= yMax + 1e-9; k++) {
			if (k * yStep - 1 >= yStep * 0.5) ticks.push(+(k * yStep).toFixed(6));
		}
		return ticks;
	});
	const xTicks = $derived.by(() => {
		const xStep = niceAtLeast(xMax / 4);
		return Array.from({ length: Math.floor(xMax / xStep + 1e-9) }, (_, i) => (i + 1) * xStep);
	});

	const headX = $derived(xOf(tValue));
	const headY = $derived(yOf(mValue));
	// Bank along the curve's on-screen slope, levelling out on the runway at
	// 0s and easing up over the first 0.6s of take-off. A slight bob keeps it
	// airborne; reduced motion drops the bob and the take-off ease, so the
	// plane just points along the curve.
	const slope = $derived(
		Math.atan2(-((H - PAD.top - PAD.bottom) / (yMax - 1)) * GROWTH * mValue, (W - PAD.left - PAD.right) / xMax)
	);
	const flying = $derived(tValue > 0 && !game.crashed);
	const bob = $derived(flying && !game.reduce ? Math.sin(tValue * 6) * 3 : 0);
	const takeOff = $derived(game.reduce ? (tValue > 0 ? 1 : 0) : Math.min(1, tValue / 0.6));
	const bank = $derived(Math.max(-70, (slope * 180) / Math.PI) * takeOff + bob);

	const travel = $derived(
		game.reduce ? 0 : 30 * tValue + 9 * Math.min(tValue, 20) ** 2 + 360 * Math.max(0, tValue - 20)
	);
	const streakLength = $derived(4 + Math.min(14, (30 + 18 * Math.min(tValue, 20)) * 0.035));
	const marker = $derived(
		cashT === null || game.cashed === null ? null : { x: xOf(cashT), y: yOf(game.cashed) }
	);
	const targetLine = $derived(
		game.target === null
			? null
			: { y: yOf(Math.min(game.target, yMax)), above: game.target > yMax, label: formatShortValue(game.target) }
	);

	function miniPathFor(top: number, from: number, to: number) {
		const end = timeAt(top);
		const miniX = (seconds: number) => 4 + (seconds / end) * (MINI.width - 8);
		const miniY = (value: number) => MINI.height - 4 - ((value - 1) / (top - 1)) * (MINI.height - 8);
		let d = '';
		for (let i = 0; i <= 24; i++) {
			const s = from + ((to - from) * i) / 24;
			d += `${i === 0 ? 'M' : 'L'}${miniX(s).toFixed(2)},${miniY(growth(s)).toFixed(2)}`;
		}
		return d;
	}
</script>

{#snippet paperPlane()}
	<g>
		<path d="M13,0L-4,-1L-8,6Z" fill="currentColor" opacity="0.55" />
		<path d="M13,0L-11,-9L-4,-1Z" fill="currentColor" />
		<path d="M13,0L-4,-1" class="stroke-card/40" stroke-width="0.75" />
	</g>
{/snippet}

{#snippet miniFlight(props: CrashMiniatureProps)}
	{@const top = Math.max(props.crash, props.target ?? 1, 1.01)}
	{@const end = timeAt(top)}
	{@const miniX = (seconds: number) => 4 + (seconds / end) * (MINI.width - 8)}
	{@const miniY = (value: number) => MINI.height - 4 - ((value - 1) / (top - 1)) * (MINI.height - 8)}
	{@const crashTime = timeAt(props.crash)}
	{@const cashTime = props.cashed === null ? null : timeAt(props.cashed)}
	<svg
		aria-hidden="true"
		viewBox="0 0 {MINI.width} {MINI.height}"
		width={MINI.width}
		height={MINI.height}
		class="shrink-0 overflow-visible"
	>
		<line x1="4" x2={MINI.width - 4} y1={MINI.height - 4} y2={MINI.height - 4} class="stroke-border" />
		{#if props.target !== null}
			<line
				x1="4"
				x2={MINI.width - 4}
				y1={miniY(props.target)}
				y2={miniY(props.target)}
				stroke-dasharray="2 3"
				class="stroke-muted-foreground/60"
			/>
		{/if}
		{#if cashTime === null}
			<path
				d={miniPathFor(top, 0, crashTime)}
				fill="none"
				stroke-width="2"
				stroke-linecap="round"
				pathLength="1"
				class={cn('stroke-rose-500', !props.reduce && 'beui-mini-draw')}
				style={!props.reduce ? 'animation-delay: 0.3s;' : undefined}
			/>
		{:else}
			<path
				d={miniPathFor(top, 0, cashTime)}
				fill="none"
				stroke-width="2"
				stroke-linecap="round"
				pathLength="1"
				class={cn('stroke-primary', !props.reduce && 'beui-mini-draw')}
				style={!props.reduce ? 'animation-delay: 0.3s;' : undefined}
			/>
			<path
				d={miniPathFor(top, cashTime, crashTime)}
				fill="none"
				stroke-width="1.5"
				stroke-dasharray="2 3"
				stroke-linecap="round"
				class={cn('stroke-muted-foreground/60', !props.reduce && 'beui-mini-fade-late')}
				style={!props.reduce ? 'animation-delay: 0.8s;' : undefined}
			/>
			<circle cx={miniX(cashTime)} cy={miniY(props.cashed ?? 1)} r="3" stroke-width="1.5" class="fill-card stroke-primary" />
		{/if}
		<path
			d={`M${miniX(crashTime) - 2.5},${miniY(props.crash) - 2.5}l5,5m0,-5l-5,5`}
			stroke-width="1.75"
			stroke-linecap="round"
			class={cn('stroke-rose-500', !props.reduce && 'beui-mini-pop-late')}
			style="transform-box: fill-box; transform-origin: center; {!props.reduce ? 'animation-delay: 0.85s;' : ''}"
		/>
	</svg>
{/snippet}

<!--
	A crash game: a paper plane flies the multiplier up a curve until it
	crashes at a random point. Cash out before it does. After a cash out the
	flight keeps going, so the player sees what they left on the table.
-->
<CrashShell game={game} aria-label={ariaLabel ?? game.text('region')} class={className} miniature={miniFlight}>
	<svg aria-hidden="true" viewBox="0 0 {W} {H}" class="block w-full">
		<defs>
			<linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="currentColor" stop-opacity="0.22" />
				<stop offset="1" stop-color="currentColor" stop-opacity="0" />
			</linearGradient>
			<!-- Grid lines fade in from the left, leaving the readout's corner clear. -->
			<linearGradient id={`${fillId}-fade`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0.2" stop-color="white" stop-opacity="0" />
				<stop offset="0.6" stop-color="white" stop-opacity="1" />
			</linearGradient>
			<mask id={`${fillId}-grid`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
				<rect width={W} height={H} fill="url(#{fillId}-fade)" />
			</mask>
		</defs>

		<!-- Speed field: far dots and near streaks stream past, faster as the
			plane climbs. Positions derive from t, so a skip would only
			flicker; it fades out then. Shown only in flight, so a parked or
			crashed graph is clean. -->
		<g class={cn('transition-opacity duration-200', flying && !game.skipping ? 'opacity-100' : 'opacity-0')}>
			{#each FAR as dot (dot.id)}
				<circle cx={wrap(dot.x - travel * 0.35, W)} cy={dot.y} r="1" class="fill-foreground/15" />
			{/each}
			{#each NEAR as streak (streak.id)}
				{@const fromX = wrap(streak.x - travel, W)}
				<line
					x1={fromX}
					x2={fromX + streakLength}
					y1={streak.y}
					y2={streak.y}
					stroke-width="1.5"
					stroke-linecap="round"
					class="stroke-foreground/10"
				/>
			{/each}
		</g>

		<g class={cn(STAGE_LABEL, 'text-muted-foreground tabular-nums')}>
			{#each yTicks as value (formatShortValue(value))}
				<g class="beui-tick-in">
					<line
						x1={PAD.left}
						x2={W - PAD.right}
						y1={yOf(value)}
						y2={yOf(value)}
						mask={value === 1 ? undefined : `url(#${fillId}-grid)`}
						class={value === 1 ? 'stroke-border' : 'stroke-foreground/[0.07]'}
					/>
					<text x={W - 2} y={yOf(value)} dy="0.32em" text-anchor="end" class="fill-current">
						{formatShortValue(value)}
					</text>
				</g>
			{/each}
			{#each xTicks as value (`x${+value.toFixed(1)}`)}
				<g class="beui-tick-in">
					<text x={xOf(value)} y={H - 8} text-anchor="middle" class="fill-current">
						{game.text('seconds', { seconds: String(+value.toFixed(1)) })}
					</text>
				</g>
			{/each}
		</g>

		{#if targetLine}
			<!-- The auto target, ahead of the plane: a dashed line that fades in
				from the left like the grid, or a caret at the top while it is
				still above the axes. It fades out once it pays. -->
			<g class="beui-tick-in text-primary">
				{#if !targetLine.above}
					<line
						opacity="0.75"
						x1={PAD.left}
						x2={W - PAD.right}
						y1={targetLine.y}
						y2={targetLine.y}
						stroke="currentColor"
						stroke-width="1.5"
						stroke-dasharray="5 4"
						mask="url(#{fillId}-grid)"
					/>
				{/if}
				<text
					x={W - PAD.right - 4}
					y={targetLine.above ? PAD.top + 4 : targetLine.y - 6}
					text-anchor="end"
					class={cn('fill-current font-medium tabular-nums', STAGE_LABEL, PRIMARY_TEXT)}
				>
					{`${game.text('autoMark', { multiplier: targetLine.label })}${targetLine.above ? ' ↑' : ''}`}
				</text>
			</g>
		{/if}

		<g class={cn('transition-colors duration-150', lostRound ? 'text-rose-500' : 'text-primary')}>
			<path d={areaPath} fill="url(#{fillId})" />
			<path d={linePath} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
		</g>
		{#if missedPath}
			<!-- After a cash out the plane's trail shows what was left on the
				table while it flies on; it clears at the crash so a finished
				graph doesn't keep a stray line behind the result. -->
			<path
				d={missedPath}
				fill="none"
				stroke-width="2"
				stroke-dasharray="4 5"
				stroke-linecap="round"
				class="beui-tick-in stroke-muted-foreground/50"
			/>
		{/if}

		{#if marker}
			<g transform="translate({marker.x.toFixed(2)},{marker.y.toFixed(2)})">
				{#if !game.reduce}
					{#key game.round}
						<!-- The player bails out: a parachute opens at the cash point and
							drifts down, swaying, before it fades. -->
						<g class="beui-chute-drift" style="transform-box: fill-box; transform-origin: 50% 0%;">
							<g class="beui-swap-scale" style="transform-box: fill-box; transform-origin: center;">
								<Parachute />
							</g>
						</g>
					{/key}
				{/if}
				<!-- The badge in the readout names the value; the curve marks where. -->
				{#key game.round}
					<circle
						r="4.5"
						stroke-width="2.5"
						class={cn('fill-card stroke-primary', game.reduce ? 'beui-tick-in' : 'beui-marker-pop')}
						style="transform-box: fill-box; transform-origin: center;"
					/>
				{/key}
			</g>
		{/if}

		<g
			transform="translate({headX.toFixed(2)},{headY.toFixed(2)})"
			class={cn(
				'transition-colors duration-150',
				// Red only for a loss, like the readout.
				lostRound ? 'text-rose-500' : game.cashed !== null ? 'text-muted-foreground' : 'text-primary'
			)}
		>
			{#if game.crashed && !game.reduce}
				{#key game.round}
					<g>
						<circle
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							vector-effect="non-scaling-stroke"
							r="28"
							class="beui-burst-ring"
							style="transform-box: fill-box; transform-origin: center;"
						/>
						{#each SHREDS as shred (shred.id)}
							<path
								d="M0,-2.5L3,2L-3,2Z"
								fill="currentColor"
								class="beui-burst-shred"
								style="--sx: {shred.x}px; --sy: {shred.y}px; --spin: {shred.spin}deg;"
							/>
						{/each}
					</g>
				{/key}
			{/if}
			<!-- Screen-space fall on the outside, the plane's bank inside it. -->
			{#key game.round}
				<g
					class={cn(
						game.crashed && !game.reduce ? 'beui-plane-tumble' : undefined,
						game.crashed && game.reduce ? 'opacity-0' : undefined
					)}
				>
					<g transform="rotate({bank.toFixed(2)}) translate(0,-3)">
						{@render paperPlane()}
					</g>
				</g>
			{/key}
			{#if game.crashed}
				<!-- Where the flight ended, left behind once the plane has fallen, so
					a finished graph still says how far it got. -->
				{#key game.round}
					<g
						class={game.reduce ? 'beui-tick-in' : 'beui-end-pop'}
						style="transform-box: fill-box; transform-origin: center;"
					>
						<circle r="7" fill="currentColor" opacity="0.15" />
						<path d="M-3,-3L3,3M3,-3L-3,3" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</g>
				{/key}
			{/if}
		</g>
	</svg>
</CrashShell>

<style>
	.beui-tick-in {
		animation: beui-tick-in 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-marker-pop {
		animation: beui-marker-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-swap-scale {
		animation: beui-swap-scale 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-chute-drift {
		animation: beui-chute-drift 2.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-burst-ring {
		animation: beui-burst-ring 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-burst-shred {
		animation: beui-burst-shred 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-plane-tumble {
		animation: beui-plane-tumble 0.6s cubic-bezier(0.55, 0, 1, 0.45) both;
	}
	.beui-end-pop {
		animation: beui-marker-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) 0.35s both;
	}
	.beui-mini-draw {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: beui-mini-draw 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-mini-fade-late {
		opacity: 0;
		animation: beui-mini-fade 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-mini-pop-late {
		opacity: 0;
		animation: beui-marker-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-tick-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-marker-pop {
		from {
			opacity: 0;
			transform: scale(0.25);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes beui-swap-scale {
		from {
			transform: scale(0.6);
		}
		to {
			transform: scale(1);
		}
	}
	@keyframes beui-chute-drift {
		0% {
			transform: translateY(2px) rotate(-12deg);
			opacity: 0;
		}
		8% {
			opacity: 1;
		}
		25% {
			transform: translateY(11px) rotate(9deg);
			opacity: 1;
		}
		50% {
			transform: translateY(21px) rotate(-6deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		75% {
			transform: translateY(31px) rotate(4deg);
		}
		100% {
			transform: translateY(40px) rotate(0deg);
			opacity: 0;
		}
	}
	@keyframes beui-burst-ring {
		from {
			transform: scale(0.1786);
			opacity: 0.7;
		}
		to {
			transform: scale(1);
			opacity: 0;
		}
	}
	@keyframes beui-burst-shred {
		from {
			transform: translate(0, 0) rotate(0deg);
			opacity: 1;
		}
		to {
			transform: translate(var(--sx, 0px), var(--sy, 0px)) rotate(var(--spin, 0deg));
			opacity: 0;
		}
	}
	@keyframes beui-plane-tumble {
		0% {
			transform: none;
			opacity: 1;
		}
		60% {
			opacity: 1;
		}
		100% {
			transform: translate(16px, 70px) rotate(150deg) scale(0.75);
			opacity: 0;
		}
	}
	@keyframes beui-mini-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes beui-mini-fade {
		to {
			opacity: 1;
		}
	}
</style>
