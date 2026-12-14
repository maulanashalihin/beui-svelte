<script lang="ts">
	import Crash from '$lib/components/motion/crash.svelte';
	import CrashBalloon from '$lib/components/motion/crash-balloon.svelte';
	import CrashTower from '$lib/components/motion/crash-tower.svelte';
	import Mines from '$lib/components/motion/mines.svelte';
	import Plinko from '$lib/components/motion/plinko.svelte';
	import SlideGame from '$lib/components/motion/slide-game.svelte';
	import Tabs from '$lib/components/motion/tabs.svelte';
	import TabsList from '$lib/components/motion/tabs-list.svelte';
	import TabsTrigger from '$lib/components/motion/tabs-trigger.svelte';
	import { formatMultiplier } from '$lib/components/motion/casino/game-parts.svelte';

	let bestPlane = $state(0);
	let bestBalloon = $state(0);
	let bestTower = $state(0);
	let bestMines = $state(0);
	let plinkoRows = $state('12');
	let plinkoScore = $state(0);
	let plinkoDrops = $state(0);
	let slideProfit = $state(0);
</script>

<svelte:head><title>Casino games — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Casino games</h1>
<p class="mt-2 text-sm text-neutral-500">
	One demo per game: crash (plane, balloon and tower), mines, plinko and slide. Cash out before
	it crashes.
</p>

<div class="mt-10 flex flex-col gap-14">
	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Crash — plane</h2>
		<div class="flex w-full max-w-md flex-col items-center gap-3">
			<p class="text-sm text-muted-foreground tabular-nums">
				Best cash out <span class="font-medium text-foreground">{formatMultiplier(bestPlane)}</span>
			</p>
			<Crash onCashOut={(multiplier: number) => (bestPlane = Math.max(bestPlane, multiplier))} />
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Crash — balloon</h2>
		<div class="flex w-full max-w-md flex-col items-center gap-3">
			<p class="text-sm text-muted-foreground tabular-nums">
				Best cash out <span class="font-medium text-foreground">{formatMultiplier(bestBalloon)}</span>
			</p>
			<CrashBalloon onCashOut={(multiplier: number) => (bestBalloon = Math.max(bestBalloon, multiplier))} />
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Crash — tower</h2>
		<div class="flex w-full max-w-md flex-col items-center gap-3">
			<p class="text-sm text-muted-foreground tabular-nums">
				Best cash out <span class="font-medium text-foreground">{formatMultiplier(bestTower)}</span>
			</p>
			<CrashTower onCashOut={(multiplier: number) => (bestTower = Math.max(bestTower, multiplier))} />
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Mines</h2>
		<div class="flex w-full max-w-md flex-col items-center gap-3">
			<p class="text-sm text-muted-foreground tabular-nums">
				Best cash out <span class="font-medium text-foreground">{formatMultiplier(bestMines)}</span>
			</p>
			<Mines onCashOut={(multiplier: number) => (bestMines = Math.max(bestMines, multiplier))} />
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Plinko</h2>
		<div class="flex w-full max-w-xl flex-col items-center gap-3">
			<Tabs bind:value={plinkoRows} variant="pill">
				<TabsList>
					{#each ['8', '12', '16'] as count (count)}
						<TabsTrigger value={count}>{count} rows</TabsTrigger>
					{/each}
				</TabsList>
			</Tabs>
			<p class="text-sm text-muted-foreground tabular-nums">
				Score <span class="font-medium text-foreground">{plinkoScore}</span> · {plinkoDrops}
				{plinkoDrops === 1 ? 'ball' : 'balls'}
			</p>
			<Plinko
				rows={Number(plinkoRows)}
				onLand={(_slot: number, value: string | number) => {
					plinkoScore += Number(value);
					plinkoDrops += 1;
				}}
			/>
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-sm font-medium text-neutral-500">Slide</h2>
		<div class="flex w-full max-w-3xl flex-col items-center gap-3">
			<p class="text-sm text-muted-foreground tabular-nums">
				Session profit
				<span class="font-medium text-foreground">
					{slideProfit >= 0 ? '+' : '−'}${Math.abs(slideProfit).toFixed(2)}
				</span>
			</p>
			<SlideGame
				onResult={(result: number, target: number, bet: number) =>
					(slideProfit += result >= target ? bet * (target - 1) : -bet)}
			/>
		</div>
	</section>
</div>
