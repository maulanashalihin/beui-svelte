<script lang="ts" module>
	import { cubicBezier } from '../../easing';
	import { EASE_IN_OUT } from '../../ease';
	import type { CrashMiniatureProps } from './crash/crash-parts.svelte';
	import { MINI, STAGE_LABEL, STAGE_W, clamp01, niceAtLeast, wrap } from './crash/crash-parts.svelte';
	import type { CrashProps, CrashReveal } from './crash/use-crash-game.svelte';
	import { timeAt } from './crash/use-crash-game.svelte';

	export type { CrashProps, CrashReveal };
	export { crashPoint } from './crash/use-crash-game.svelte';
	export { formatMultiplier } from './casino/game-parts.svelte';

	// Stage geometry in SVG units; the stage scales to its container's width.
	const W = STAGE_W;
	const H = 280;
	// The balloon sits centre right, clear of the readout; the tape runs down the right edge.
	const BX = 262;
	const TAPE_X = 348;
	// The balloon's envelope centre once aloft, and the tape caret beside it.
	const LEVEL = 112;
	// The highest a target mark sits, so its flag stays on the stage.
	const TARGET_PIN = 14;
	const GROUND_Y = H - 24;
	// The basket's bottom is 51 units under the envelope centre.
	const PARKED = GROUND_Y - 51;
	// Tape units per unit of ln(multiplier): 1× to 2× spans about 166 units.
	const PX = 240;
	// Clouds stop speeding up past 100×.
	const CLOUD_CAP = PX * Math.log(100);
	// The lift-off takes this long before the balloon holds and the world scrolls.
	const LIFT = 1.2;
	const riseEase = cubicBezier(...EASE_IN_OUT);

	// The basket drops out of the sky, accelerating (0.6s, EASE_IN).
	// Fabric torn from the envelope, thrown round it and pulled down a little.
	const SHARDS = Array.from({ length: 8 }, (_, i) => {
		const angle = ((i * 45 + (i % 2) * 12) * Math.PI) / 180;
		const reach = 30 + (i % 3) * 9;
		return {
			id: i,
			x0: Math.cos(angle) * 12,
			y0: Math.sin(angle) * 12,
			x: Math.cos(angle) * reach,
			y: Math.sin(angle) * reach + 14,
			spin: (i % 2 ? 1 : -1) * (120 + i * 25)
		};
	});

	// Two depths: far clouds are small, faint and slow; near ones bigger and quicker.
	const CLOUDS = [
		{ id: 0, x: 60, y: 40, size: 0.7, speed: 0.45, opacity: 0.04 },
		{ id: 1, x: 200, y: 150, size: 0.6, speed: 0.45, opacity: 0.04 },
		{ id: 2, x: 310, y: 250, size: 0.75, speed: 0.45, opacity: 0.04 },
		{ id: 3, x: 150, y: 90, size: 1.1, speed: 1.4, opacity: 0.07 },
		{ id: 4, x: 290, y: 20, size: 1.2, speed: 1.4, opacity: 0.07 },
		{ id: 5, x: 90, y: 220, size: 1, speed: 1.4, opacity: 0.07 }
	];
	const SPAN = H + 40;

	// Fixed-altitude sights in the column between the readout and the balloon.
	const JET_T = timeAt(10);
	const FLOCK = [
		{ id: 0, x: 0, y: 0, phase: 0 },
		{ id: 1, x: -11, y: 7, phase: 1.3 },
		{ id: 2, x: 10, y: 9, phase: 2.6 }
	];

	/** The next step up the 1, 2, 5 ladder. */
	function nextStep(step: number) {
		const unit = Math.round(step / 10 ** Math.floor(Math.log10(step) + 1e-9));
		return Number((step * (unit === 2 ? 2.5 : 2)).toPrecision(12));
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { growth as growthValue, timeAt as timeAtValue, useCrashGame } from './crash/use-crash-game.svelte';
	import CrashShell from './crash/crash-shell.svelte';
	import Parachute from './crash/parachute.svelte';
	import { formatShort as formatShortValue, PRIMARY_TEXT } from './casino/game-parts.svelte';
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

	const tapeId = untrack(() => `crash-balloon-${Math.random().toString(36).slice(2, 10)}`);

	const tValue = $derived(game.t);
	const mValue = $derived(growthValue(tValue));
	// Everything that scrolls derives from ln(m), so a skip just scrolls faster.
	const climb = $derived(PX * Math.log(mValue));
	const lift = $derived(tValue <= 0 ? 0 : game.reduce ? 1 : riseEase(Math.min(1, tValue / LIFT)));
	const balloonY = $derived(PARKED + (LEVEL - PARKED) * lift);
	// Sway eases in with the lift and freezes at the crash with the clock.
	const sway = $derived(game.reduce ? 0 : lift);
	const tilt = $derived(Math.sin(tValue * 1.6) * 2 * sway);
	const drift = $derived(Math.sin(tValue * 1.1 + 0.6) * 2 * sway);
	// Clouds speed up as the climb goes on, up to 100×, then hold that speed
	// so a very long climb can't strobe them.
	const travel = $derived.by(() => {
		const eased = Math.min(climb, CLOUD_CAP);
		return game.reduce ? 0 : climb + (eased ** 2) / 600 + (eased / 300) * (climb - eased);
	});
	const tone = $derived(
		game.lost ? 'text-rose-500' : game.cashed !== null ? 'text-muted-foreground' : 'text-primary'
	);
	// The basket falls clear of the stage, or stays put if it never left the ground.
	const fall = $derived((H + 10 - (balloonY + 42)) * lift);
	// Where an altitude sits on screen: the tape, its markers and the landmarks share it.
	const atAltitude = (value: number) => LEVEL - (Math.log(value) - Math.log(mValue)) * PX;
	const flagY = $derived(game.cashed === null ? null : atAltitude(game.cashed));

	const tapeTicks = $derived.by(() => {
		// Multipliers at the top and bottom edges of the stage.
		const top = mValue * Math.exp(LEVEL / PX);
		const bottom = Math.max(1, mValue * Math.exp((LEVEL - H) / PX));
		// The finest step still 8 units apart where ticks sit widest; denser ticks
		// further up fade out by spacing, so steps hand over without a jump.
		const base = niceAtLeast((bottom * 8) / PX);
		const ticks: { value: number; y: number; tick: number; label: number }[] = [];
		for (let k = Math.ceil(bottom / base - 1e-9); k * base <= top; k++) {
			const value = Number((k * base).toPrecision(12));
			// A tick's weight is the coarsest step it lands on.
			let level = base;
			for (let step = base; step <= value; step = nextStep(step)) {
				if (Math.abs(value / step - Math.round(value / step)) < 1e-6) level = step;
			}
			const gap = PX * Math.log1p(level / value);
			const tick = clamp01((gap - 8) / 10);
			if (tick === 0) continue;
			ticks.push({
				value,
				y: LEVEL - (Math.log(value) - Math.log(mValue)) * PX,
				tick,
				label: clamp01((gap - 56) / 16)
			});
		}
		return ticks;
	});

	const landmarks = $derived.by(() => {
		const sights = [
			// Close to the balloon, clear of the readout on narrow stages.
			{ value: 3, x: 208 },
			// The jet crosses the column slowly, nose left.
			{ value: 10, x: 204 - (tValue - JET_T) * 2.5 },
			{ value: 100, x: 210 }
		];
		return sights
			.map((sight) => ({ ...sight, y: atAltitude(sight.value) }))
			.filter((sight) => sight.y >= -30 && sight.y <= H + 30)
			.map((sight) => {
				// 0.4 at rest, peaking at 0.8 level with the balloon.
				const near =
					Math.abs(sight.y - LEVEL) < 40 ? 0.5 + 0.5 * Math.cos((Math.PI * (sight.y - LEVEL)) / 40) : 0;
				return { ...sight, opacity: 0.4 + 0.4 * near };
			});
	});
</script>

{#snippet envelope()}
	<g>
		<path
			d="M0,-26C16,-26 26,-14 26,-2C26,12 12,20 7,28L-7,28C-12,20 -26,12 -26,-2C-26,-14 -16,-26 0,-26Z"
			fill="currentColor"
		/>
		<path d="M0,-26C10,-12 10,14 4,28L-4,28C-10,14 -10,-12 0,-26Z" class="fill-card/25" />
		<rect x="-6" y="28" width="12" height="3" rx="1" fill="currentColor" opacity="0.7" />
	</g>
{/snippet}

{#snippet miniAltitude(props: CrashMiniatureProps)}
	{@const top = Math.max(props.crash, props.target ?? 1, 1.01)}
	{@const miniY = (value: number) => MINI.height - 4 - (Math.log(value) / Math.log(top)) * (MINI.height - 14)}
	{@const tape = 12}
	{@const wonMini = props.cashed !== null}
	{@const reach = wonMini ? props.cashed : props.crash}
	{@const after = (extra: number) => (props.reduce ? 0 : 0.3 + extra)}
	<svg
		aria-hidden="true"
		viewBox="0 0 {MINI.width} {MINI.height}"
		width={MINI.width}
		height={MINI.height}
		class="shrink-0 overflow-visible"
	>
		<line x1={tape} x2={tape} y1="4" y2={MINI.height - 4} class="stroke-border" />
		<line x1={tape - 3} x2={tape + 3} y1={MINI.height - 4} y2={MINI.height - 4} class="stroke-border" />
		{#if props.target !== null}
			<line
				x1={tape}
				x2={MINI.width - 4}
				y1={miniY(props.target)}
				y2={miniY(props.target)}
				stroke-dasharray="2 3"
				class="stroke-muted-foreground/60"
			/>
		{/if}
		<!-- The climb up the tape, replayed. -->
		<path
			d={`M${tape},${miniY(1)}L${tape},${miniY(reach ?? 1)}`}
			fill="none"
			stroke-width="2.5"
			stroke-linecap="round"
			pathLength="1"
			class={cn(wonMini ? 'stroke-primary' : 'stroke-rose-500', !props.reduce && 'beui-balloon-mini-draw')}
			style={!props.reduce ? `animation-delay: ${after(0)}s;` : undefined}
		/>
		{#if wonMini}
			<path
				d={`M${tape},${miniY(props.cashed ?? 1)}L${tape},${miniY(props.crash)}`}
				fill="none"
				stroke-width="1.5"
				stroke-dasharray="2 3"
				class={cn('stroke-muted-foreground/60', !props.reduce && 'beui-balloon-mini-fade')}
				style={!props.reduce ? `animation-delay: ${after(0.5)}s;` : undefined}
			/>
			<line x1={tape} x2="34" y1={miniY(props.cashed ?? 1)} y2={miniY(props.cashed ?? 1)} stroke-dasharray="1 2" class="stroke-primary/50" />
			<g transform="translate(40,{(miniY(props.cashed ?? 1) - 5).toFixed(2)}) scale(0.6)">
				<g
					class={cn(!props.reduce && 'beui-balloon-mini-pop')}
					style="transform-box: fill-box; transform-origin: center; {!props.reduce ? `animation-delay: ${after(0.45)}s;` : ''}"
				>
					<Parachute />
				</g>
			</g>
		{/if}
		<line x1={tape} x2="56" y1={miniY(props.crash)} y2={miniY(props.crash)} stroke-dasharray="1 2" class="stroke-muted-foreground/50" />
		<g transform="translate(64,{miniY(props.crash).toFixed(2)})">
			<g
				class={cn(!props.reduce && 'beui-balloon-mini-pop')}
				style="transform-box: fill-box; transform-origin: center; {!props.reduce ? `animation-delay: ${after(0.55)}s;` : ''}"
			>
				<g transform="scale(0.26)" opacity="0.45" class={wonMini ? 'text-muted-foreground' : 'text-rose-500'}>
					{@render envelope()}
				</g>
				<path d="M-3,-3L3,3M3,-3L-3,3" stroke-width="1.75" stroke-linecap="round" class="stroke-rose-500" />
			</g>
		</g>
	</svg>
{/snippet}

<!--
	Crash, drawn as a hot-air balloon on an altimeter: the multiplier is the
	altitude. The balloon lifts off and holds while the tape and clouds scroll
	past; cash out to bail before the envelope pops.
-->
<CrashShell game={game} aria-label={ariaLabel ?? game.text('region')} class={className} miniature={miniAltitude}>
	<svg aria-hidden="true" viewBox="0 0 {W} {H}" class="block w-full">
		<defs>
			<!-- The tape fades out at its ends like a drum turning away. -->
			<linearGradient id={`${tapeId}-fade`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="white" stop-opacity="0" />
				<stop offset="0.18" stop-color="white" stop-opacity="1" />
				<stop offset="0.82" stop-color="white" stop-opacity="1" />
				<stop offset="1" stop-color="white" stop-opacity="0" />
			</linearGradient>
			<mask id={`${tapeId}-tape`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
				<rect width={W} height={H} fill="url(#{tapeId}-fade)" />
			</mask>
		</defs>

		<!-- Clouds and sights stream with t, so a skip would only flicker them:
			they fade out while it runs. Reduced motion keeps the clouds still
			and leaves the sights out, since they would still scroll. -->
		<g class={cn('transition-opacity duration-200', game.skipping ? 'opacity-0' : 'opacity-100')}>
			{#each CLOUDS as cloud (cloud.id)}
				<g
					transform="translate({cloud.x},{wrap(cloud.y + travel * cloud.speed, SPAN) - 20}) scale({cloud.size})"
					opacity={cloud.opacity}
					class="fill-foreground"
				>
					<rect x="-18" y="-4" width="36" height="10" rx="5" />
					<circle cx="-5" cy="-4" r="8" />
					<circle cx="7" cy="-2" r="6" />
				</g>
			{/each}

			<g
				transform="translate(0,{game.reduce ? 0 : climb.toFixed(2)})"
				class={cn('transition-opacity duration-200', game.reduce && tValue > 0 ? 'opacity-0' : 'opacity-100')}
			>
				<rect y={GROUND_Y} width={W} height={H - GROUND_Y} class="fill-foreground/[0.05]" />
				<line x1="0" x2={W} y1={GROUND_Y} y2={GROUND_Y} class="stroke-border" />
				<ellipse cx={BX} cy={GROUND_Y + 3} rx="14" ry="2.5" opacity={1 - lift} class="fill-foreground/10" />
			</g>

			{#if !game.reduce}
				<!-- A flock at 3×, a jet at 10× and a satellite at 100×, each brightening as the balloon passes it. -->
				<g class="text-foreground">
					{#each landmarks as sight (sight.value)}
						<g transform="translate({sight.x.toFixed(2)},{sight.y.toFixed(2)})" opacity={sight.opacity}>
							{#if sight.value === 3}
								{#each FLOCK as bird (bird.id)}
									{@const flap = Math.sin(tValue * 9 + bird.phase) * 2.5}
									<path
										d={`M${bird.x - 4},${(bird.y - flap).toFixed(2)}L${bird.x},${bird.y}L${bird.x + 4},${(bird.y - flap).toFixed(2)}`}
										fill="none"
										stroke="currentColor"
										stroke-width="1.25"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								{/each}
							{:else if sight.value === 10}
								<g>
									<line x1="9" x2="30" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.35" />
									<path d="M-7,0L-4,-1.5H7L9,-4.5H10L9.5,0Z" fill="currentColor" />
									<path d="M-1,-0.5L4,4.5H5.5L3.5,-0.5Z" fill="currentColor" />
								</g>
							{:else}
								<g>
									<rect x="-3" y="-2.5" width="6" height="5" rx="1" fill="currentColor" />
									<rect x="-13" y="-2" width="8" height="4" fill="none" stroke="currentColor" />
									<rect x="5" y="-2" width="8" height="4" fill="none" stroke="currentColor" />
									<path d="M-5,0H-3M3,0H5M0,-2.5V-6" stroke="currentColor" />
									<circle cy="-7" r="1.25" opacity={Math.sin(tValue * 5) > 0.2 ? 1 : 0.15} class="fill-primary" />
								</g>
							{/if}
						</g>
					{/each}
				</g>
			{/if}
		</g>

		<!-- Ties the balloon to its reading on the tape once it holds altitude. -->
		<line
			x1={BX + 34}
			x2={TAPE_X - 10}
			y1={LEVEL}
			y2={LEVEL}
			stroke-dasharray="2 4"
			opacity={lift}
			class="stroke-foreground/15"
		/>

		<!-- The altimeter: ticks for the multipliers in view, scrolling down on a log scale as the balloon climbs. -->
		<g mask="url(#{tapeId}-tape)" class={cn(STAGE_LABEL, 'text-muted-foreground tabular-nums')}>
			<rect x={TAPE_X} width={W - TAPE_X} height={H} class="fill-foreground/[0.03]" />
			<line x1={TAPE_X} x2={TAPE_X} y1="0" y2={H} class="stroke-border" />
			{#each tapeTicks as tick (tick.value)}
				<g transform="translate({TAPE_X},{tick.y.toFixed(2)})">
					<line x2={5 + 7 * tick.label} opacity={tick.tick} class="stroke-foreground/30" />
					{#if tick.label > 0}
						<text x={W - TAPE_X - 2} dy="0.32em" text-anchor="end" opacity={tick.label} class="fill-current">
							{formatShortValue(tick.value)}
						</text>
					{/if}
				</g>
			{/each}
		</g>

		{#if game.ghost !== null}
			{@const ghostValue = game.ghost}
			<!-- Last round's crash point, a quiet trace to climb past. -->
			<g transform="translate({TAPE_X},{atAltitude(ghostValue).toFixed(2)})" class="text-muted-foreground/60">
				<g class="beui-tick-in">
					<line x2="12" stroke="currentColor" stroke-dasharray="2 2" />
					<path d="M-8.5,-2.5L-3.5,2.5M-3.5,-2.5L-8.5,2.5" stroke="currentColor" stroke-width="1.25" />
					<!-- Dropped when it would print over the target's label. -->
					{#if !(game.target !== null && Math.abs(atAltitude(ghostValue) - Math.max(atAltitude(game.target), TARGET_PIN)) < 12)}
						<text x="-12" dy="0.32em" text-anchor="end" class={cn(STAGE_LABEL, 'fill-muted-foreground tabular-nums')}>
							{formatShortValue(ghostValue)}
						</text>
					{/if}
				</g>
			</g>
		{/if}

		{#if game.target !== null}
			{@const targetValue = game.target}
			{@const targetY = atAltitude(targetValue)}
			<!-- The auto target. On the frame it pays it fades and the cash-out
				flag takes over; the exiting copy keeps its last position. -->
			<g class="beui-tick-in text-primary">
				<!-- The marks stay quiet; the label keeps full contrast. A target
					above the view pins to the top with an arrow, like the plane's. -->
				<g transform="translate({TAPE_X},{Math.max(targetY, TARGET_PIN).toFixed(2)})">
					{#if targetY >= TARGET_PIN}
						<line x2={W - TAPE_X} stroke="currentColor" stroke-dasharray="3 3" stroke-width="1.25" opacity="0.7" />
					{/if}
					<path d="M0,0V-10L8,-7L0,-4" fill="none" stroke="currentColor" stroke-linejoin="round" opacity="0.7" />
					<text x="-12" dy="0.32em" text-anchor="end" class={cn('fill-current', STAGE_LABEL, PRIMARY_TEXT)}>
						{targetY < TARGET_PIN
							? `${game.text('targetMarkValue', { multiplier: formatShortValue(targetValue) })} ↑`
							: game.text('targetMark')}
					</text>
				</g>
			</g>
		{/if}

		{#if flagY !== null}
			<g transform="translate({TAPE_X},{flagY.toFixed(2)})" class="text-primary">
				{#key game.round}
					<g class={game.reduce ? 'beui-tick-in' : 'beui-flag-pop'} style="transform-box: fill-box; transform-origin: center;">
						<line x1="0" x2="14" y1="0" y2="0" stroke="currentColor" stroke-width="1.5" />
						<path d="M0,0V-10L8,-7L0,-4Z" fill="currentColor" />
					</g>
				{/key}
			</g>
		{/if}

		<g transform="translate({TAPE_X},{LEVEL})" class={cn('transition-colors duration-150', game.lost ? 'text-rose-500' : 'text-primary')}>
			<line x1="0" x2={W - TAPE_X} opacity="0.5" stroke="currentColor" />
			{#key game.pulse}
				<g
					class={game.pulse > 0 && !game.reduce ? 'beui-caret-pop' : undefined}
					style="transform-box: fill-box; transform-origin: center;"
				>
					<path d="M-9,-4.5L-2,0L-9,4.5Z" fill="currentColor" />
				</g>
			{/key}
		</g>

		{#if game.cashed !== null && !game.reduce && timeAtValue(game.cashed) >= LIFT}
			<!-- The player bails out from the basket and drifts down under a chute,
				once the balloon is aloft; a cash out on the ground has no drop. -->
			<g transform="translate({BX + 8},{(balloonY + 48).toFixed(2)})">
				{#key game.round}
					<g class="beui-balloon-chute" style="transform-box: fill-box; transform-origin: 50% 0%;">
						<g class="beui-swap-scale" style="transform-box: fill-box; transform-origin: center;">
							<Parachute />
						</g>
					</g>
				{/key}
			</g>
		{/if}

		<g transform="translate({BX},{balloonY.toFixed(2)})" class={cn('transition-colors duration-150', tone)}>
			{#if game.crashed && !game.reduce}
				{#key game.round}
					<g>
						<circle
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							vector-effect="non-scaling-stroke"
							r="48"
							class="beui-burst-ring"
							style="transform-box: fill-box; transform-origin: center;"
						/>
						{#each SHARDS as shard (shard.id)}
							<path
								d="M-3,-2Q0,-4 3,-2L2,2Q0,1 -2,2Z"
								fill="currentColor"
								class="beui-balloon-shard"
								style="--x0: {shard.x0}px; --y0: {shard.y0}px; --sx: {shard.x}px; --sy: {shard.y}px; --spin: {shard.spin}deg;"
							/>
						{/each}
					</g>
				{/key}
			{/if}
			<!-- Remounts per round, so a new balloon fades in where the last one popped. -->
			{#key game.round}
				<g class={cn(game.round > 0 && 'beui-tick-in', game.crashed && game.reduce ? 'opacity-0' : undefined)}>
					<g transform="translate({drift.toFixed(2)},0) rotate({tilt.toFixed(2)})">
						<g
							class={game.crashed && !game.reduce ? 'beui-basket-drop' : undefined}
							style="--fall: {fall}px; transform-box: fill-box; transform-origin: center;"
						>
							<path d="M-6,31L-5,42M6,31L5,42" stroke="currentColor" stroke-width="0.75" opacity="0.6" />
							<rect x="-6" y="42" width="12" height="9" rx="1.5" class="fill-foreground/60" />
							<line x1="-6.5" x2="6.5" y1="42.5" y2="42.5" stroke-width="1.5" class="stroke-foreground/70" />
						</g>
						<g
							class={game.crashed && !game.reduce ? 'beui-envelope-pop' : undefined}
							style="transform-box: fill-box; transform-origin: center;"
						>
							{@render envelope()}
						</g>
					</g>
				</g>
			{/key}
		</g>
	</svg>
</CrashShell>

<style>
	.beui-tick-in {
		animation: beui-tick-in 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-flag-pop {
		animation: beui-flag-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-caret-pop {
		animation: beui-caret-pop 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	.beui-swap-scale {
		animation: beui-swap-scale 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-balloon-chute {
		animation: beui-balloon-chute 2.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-burst-ring {
		animation: beui-balloon-burst-ring 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-balloon-shard {
		animation: beui-balloon-shard 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-basket-drop {
		animation: beui-basket-drop 0.6s cubic-bezier(0.55, 0, 1, 0.45) both;
	}
	.beui-envelope-pop {
		animation: beui-envelope-pop 0.12s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-balloon-mini-draw {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: beui-balloon-mini-draw 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-balloon-mini-fade {
		opacity: 0;
		animation: beui-balloon-mini-fade 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-balloon-mini-pop {
		opacity: 0;
		animation: beui-flag-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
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
			transform: scale(0.25);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes beui-caret-pop {
		from {
			transform: scale(1.5);
		}
		60% {
			transform: scale(0.99);
		}
		to {
			transform: scale(1);
		}
	}
	@keyframes beui-swap-scale {
		from {
			transform: scale(0.5);
		}
		to {
			transform: scale(1);
		}
	}
	@keyframes beui-balloon-chute {
		0% {
			transform: translateY(0) rotate(-10deg);
			opacity: 0;
		}
		8% {
			opacity: 1;
		}
		25% {
			transform: translateY(24px) rotate(8deg);
			opacity: 1;
		}
		50% {
			transform: translateY(48px) rotate(-5deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		75% {
			transform: translateY(72px) rotate(3deg);
		}
		100% {
			transform: translateY(96px) rotate(0deg);
			opacity: 0;
		}
	}
	@keyframes beui-balloon-burst-ring {
		from {
			transform: scale(0.25);
			opacity: 0.7;
		}
		to {
			transform: scale(1);
			opacity: 0;
		}
	}
	@keyframes beui-balloon-shard {
		from {
			transform: translate(var(--x0, 0px), var(--y0, 0px)) rotate(0deg);
			opacity: 1;
		}
		to {
			transform: translate(var(--sx, 0px), var(--sy, 0px)) rotate(var(--spin, 0deg));
			opacity: 0;
		}
	}
	@keyframes beui-basket-drop {
		to {
			transform: translateY(var(--fall, 0px)) rotate(14deg);
		}
	}
	@keyframes beui-envelope-pop {
		to {
			transform: scale(1.15);
			opacity: 0;
		}
	}
	@keyframes beui-balloon-mini-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes beui-balloon-mini-fade {
		to {
			opacity: 1;
		}
	}
</style>
