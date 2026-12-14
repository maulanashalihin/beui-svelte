<script lang="ts">
	import BumpChart from '$lib/components/charts/bump-chart.svelte';
	import CandlestickChart from '$lib/components/charts/candlestick-chart.svelte';
	import CompositionChart from '$lib/components/charts/composition-chart.svelte';
	import FunnelChart from '$lib/components/charts/funnel-chart.svelte';
	import HeatCalendar from '$lib/components/charts/heat-calendar.svelte';
	import LiquidityHeatmap from '$lib/components/charts/liquidity-heatmap.svelte';
	import OrderBook from '$lib/components/charts/order-book.svelte';
	import PriceTargetFan from '$lib/components/charts/price-target-fan.svelte';
	import ReturnsCalendar from '$lib/components/charts/returns-calendar.svelte';
	import SankeyChart from '$lib/components/charts/sankey-chart.svelte';
	import Treemap from '$lib/components/charts/treemap.svelte';
	import VolumeProfile from '$lib/components/charts/volume-profile.svelte';

	// --- Sankey (React preview data) ---
	const sankeyNodes = [
		{ id: 'subscriptions', label: 'Subscriptions', color: '#2563eb' },
		{ id: 'services', label: 'Services', color: '#38bdf8' },
		{ id: 'marketplace', label: 'Marketplace', color: '#06b6d4' },
		{ id: 'revenue', label: 'Revenue', color: '#64748b' },
		{ id: 'cost', label: 'Cost of revenue', color: '#e11d48' },
		{ id: 'gross', label: 'Gross profit', color: '#0d9488' },
		{ id: 'rnd', label: 'R&D', color: '#f59e0b' },
		{ id: 'sales', label: 'Sales & marketing', color: '#fb923c' },
		{ id: 'admin', label: 'G&A', color: '#fbbf24' },
		{ id: 'operating', label: 'Operating profit', color: '#16a34a' }
	];
	const sankeyFlows = (v: Record<string, number>) => [
		{ source: 'subscriptions', target: 'revenue', value: v.subscriptions },
		{ source: 'services', target: 'revenue', value: v.services },
		{ source: 'marketplace', target: 'revenue', value: v.marketplace },
		{ source: 'revenue', target: 'cost', value: v.cost },
		{
			source: 'revenue',
			target: 'gross',
			value: v.subscriptions + v.services + v.marketplace - v.cost
		},
		{ source: 'gross', target: 'rnd', value: v.rnd },
		{ source: 'gross', target: 'sales', value: v.sales },
		{ source: 'gross', target: 'admin', value: v.admin },
		{
			source: 'gross',
			target: 'operating',
			value: v.subscriptions + v.services + v.marketplace - v.cost - v.rnd - v.sales - v.admin
		}
	];
	const sankeyQuarters = {
		q2: sankeyFlows({
			subscriptions: 62,
			services: 18,
			marketplace: 10,
			cost: 34,
			rnd: 20,
			sales: 16,
			admin: 7
		}),
		q3: sankeyFlows({
			subscriptions: 70,
			services: 17,
			marketplace: 14,
			cost: 36,
			rnd: 22,
			sales: 17,
			admin: 7
		})
	};
	let sankeyQuarter = $state<keyof typeof sankeyQuarters>('q3');
	const usdM = (value: number) => `$${value.toLocaleString('en-US')}M`;

	// --- Treemap (React preview data, Q1) ---
	const treemapGroups = [
		{ id: 'technology', label: 'Technology', color: '#3454b5', companies: ['AAPL', 'MSFT', 'NVDA'] },
		{ id: 'healthcare', label: 'Healthcare', color: '#087e6c', companies: ['LLY', 'UNH', 'JNJ'] },
		{ id: 'finance', label: 'Finance', color: '#7c3db5', companies: ['JPM', 'V', 'BAC'] },
		{ id: 'energy', label: 'Energy', color: '#a35318', companies: ['XOM', 'CVX', 'SHEL'] }
	];
	const treemapValues = [210, 190, 130, 128, 85, 45, 80, 95, 30, 74, 62, 44];
	const treemapData = treemapGroups.map((group, i) => ({
		id: group.id,
		label: group.label,
		color: group.color,
		children: group.companies.map((company, j) => ({
			id: company,
			label: company,
			value: treemapValues[i * 3 + j] * 1000
		}))
	}));
	const treemapFormat = (value: number) =>
		value.toLocaleString('en-US', {
			style: 'currency',
			currency: 'USD',
			notation: 'compact',
			maximumFractionDigits: 1
		});

	// --- Candlestick (seeded, React preview generator) ---
	type Candle = {
		id: string;
		label: string;
		open: number;
		high: number;
		low: number;
		close: number;
		volume: number;
	};
	const STEP = 300;
	const START = 12 * 3600;
	const candleLabel = (seconds: number) =>
		`${String(Math.floor(seconds / 3600) % 24).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}`;
	function seedCandles(count: number): Candle[] {
		const candles: Candle[] = [];
		let close = 2380;
		for (let index = 0; index < count; index++) {
			const open = close;
			close = open * (1 + Math.sin(index * 0.7) * 0.004 + Math.cos(index * 0.23) * 0.003);
			const reach = Math.abs(close - open) * 0.6 + 1.5 + Math.abs(Math.sin(index * 1.9)) * 3;
			const start = START + index * STEP;
			candles.push({
				id: String(start),
				label: candleLabel(start),
				open,
				close,
				high: Math.max(open, close) + reach * Math.abs(Math.cos(index * 1.3)),
				low: Math.min(open, close) - reach * Math.abs(Math.sin(index * 0.9)),
				volume: 120 + Math.abs(Math.sin(index * 0.6)) * 420
			});
		}
		return candles;
	}
	const staticCandles = seedCandles(48);

	// --- Composition ---
	const compPeriods = Array.from({ length: 36 }, (_, index) =>
		new Date(Date.UTC(2026, 7, index + 1)).toLocaleDateString('en', {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		})
	);
	const compSeries = [
		{ id: 'organic', name: 'Organic search', color: '#2563eb', base: 46, trend: -0.45 },
		{ id: 'direct', name: 'Direct', color: '#38bdf8', base: 24, trend: 0.12 },
		{ id: 'referral', name: 'Referrals', color: '#0d9488', base: 10, trend: 0.32 },
		{ id: 'social', name: 'Social', color: '#fbbf24', base: 12, trend: 0.06 },
		{ id: 'email', name: 'Email', color: '#f472b6', base: 5, trend: 0.09 },
		{ id: 'other', name: 'Other', color: '#a1a1aa', base: 3, trend: 0.02 }
	].map(({ base, trend, ...row }, i) => ({
		...row,
		values: compPeriods.map((_, day) =>
			Math.round((base + day * trend + Math.sin(day * 1.7 + i * 2) * Math.min(base / 3, 5)) * 120)
		)
	}));

	// --- Funnel ---
	const funnelLabels = ['Visitors', 'Signed up', 'Activated', 'Started trial', 'Subscribed'];
	const funnelCohorts = [
		[24000, 15600, 10800, 7200, 4320],
		[28000, 18200, 13650, 9100, 6370],
		[22000, 13200, 7920, 4752, 2376]
	];
	let funnelDirection = $state<'vertical' | 'horizontal'>('vertical');
	let funnelCohort = $state(0);

	// --- Liquidity ---
	function liquiditySnapshots(phase: number) {
		return Array.from({ length: 24 }, (_, time) => ({
			id: `minute-${time}`,
			label: `14:${String(time * 2).padStart(2, '0')}`,
			price: 245.5 + Math.sin(time * 0.27 + phase * 0.4) * 1.2 + time * 0.035,
			levels: Array.from({ length: 18 }, (_, row) => {
				const price = 250 - row * 0.5;
				const shelf =
					Math.exp(-((row - 4 - Math.sin(time * 0.18 + phase) * 0.7) ** 2) / 0.8) +
					Math.exp(-((row - 13 + Math.cos(time * 0.15 + phase) * 0.8) ** 2) / 1.2);
				const noise = (Math.sin(row * 12.9 + time * 7.3 + phase * 2.1) + 1) / 2;
				return {
					price,
					size: Math.round(90 + noise * 350 + shelf * (1500 + Math.sin(time * 0.3 + phase) * 450))
				};
			})
		}));
	}
	let liqPhase = $state(0);
	const liqSnaps = $derived(liquiditySnapshots(liqPhase));

	// --- Bump ---
	const bumpPeriods = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
	const bumpInitial = [
		{ id: 'studio', name: 'Studio', ranks: [4, 3, 2, 3, 2, 1], color: '#0285f7' },
		{ id: 'canvas', name: 'Canvas', ranks: [1, 1, 3, 2, 1, 2], color: '#0d9488' },
		{ id: 'layers', name: 'Layers', ranks: [3, 2, 1, 1, 3, 3], color: '#f59e0b' },
		{ id: 'orbit', name: 'Orbit', ranks: [2, 4, 5, 4, 5, 4], color: '#16a34a' },
		{ id: 'frame', name: 'Frame', ranks: [5, 5, 4, 5, 4, 5], color: '#f43f5e' }
	];
	let bumpSeries = $state(bumpInitial);
	function shuffleBump() {
		const columns = bumpPeriods.map(() => {
			const ranks = bumpInitial.map((_, index) => index + 1);
			for (let i = ranks.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1));
				[ranks[i], ranks[j]] = [ranks[j], ranks[i]];
			}
			return ranks;
		});
		bumpSeries = bumpInitial.map((row, index) => ({
			...row,
			ranks: columns.map((ranks) => ranks[index])
		}));
	}

	// --- Order book ---
	const askSizes = [284, 574, 363, 278, 1800, 2200, 1100, 1200, 782];
	const bidSizes = [194, 543, 314, 592, 715, 744, 789, 735, 1100];
	function orderSnapshot(tick: number) {
		const side = (sizes: number[], direction: number) =>
			sizes.map((size, index) => {
				const phase = (index + (direction === 1 ? 1 : 0)) % 3;
				const lastUpdate = tick - ((tick + phase) % 3);
				return {
					price: Number((245.85 + direction * (index + 1) * 0.15).toFixed(2)),
					size:
						lastUpdate <= 0
							? size
							: Math.round(
									size * (1 + Math.sin(lastUpdate * 1.3 + index * 2.1 + direction) * 0.32)
								)
				};
			});
		return { asks: side(askSizes, 1), bids: side(bidSizes, -1) };
	}
	let obTick = $state(0);
	let obSelected = $state<number | null>(null);
	const obBook = $derived(orderSnapshot(obTick));

	// --- Heat calendar ---
	function demoLevel(week: number, day: number) {
		const s = Math.sin(week * 12.9898 + day * 78.233) * 43758.5453;
		const r = s - Math.floor(s);
		return day >= 5 ? Math.max(0, r - 0.55) * 1.4 : r;
	}
	const heatValues = Array.from({ length: 16 }, (_, w) =>
		Array.from({ length: 7 }, (_, d) => demoLevel(w, d))
	);

	// --- Returns calendar ---
	const returnsYears = [2021, 2022, 2023, 2024, 2025];
	const returnsData: number[][] = (() => {
		let seed = 2021;
		const rnd = () => {
			seed = (seed * 1103515245 + 12345) & 0x7fffffff;
			return seed / 0x7fffffff;
		};
		return returnsYears.map((_, yi) =>
			Array.from({ length: 12 }, () =>
				Math.round(((yi === 1 ? -1.6 : 0.9) + (rnd() - 0.5) * 12) * 10) / 10
			)
		);
	})();

	// --- Volume profile ---
	const vpVolumes = [
		18, 27, 36, 52, 70, 96, 135, 172, 205, 241, 278, 225, 192, 146, 108, 79, 56, 42, 31, 22, 16,
		11, 8, 5
	];
	const vpData = vpVolumes.map((volume, i) => ({
		id: `price-${64000 + i * 100}`,
		priceLow: 64000 + i * 100,
		priceHigh: 64100 + i * 100,
		volume
	}));

	// --- Price target fan ---
	const fanHistory = [
		{ date: '2025-09-14', price: 158.4 },
		{ date: '2025-10-14', price: 164.2 },
		{ date: '2025-11-14', price: 160.8 },
		{ date: '2025-12-14', price: 173.1 },
		{ date: '2026-01-14', price: 170.6 },
		{ date: '2026-02-14', price: 181.3 },
		{ date: '2026-03-14', price: 175.8 },
		{ date: '2026-04-14', price: 183.7 },
		{ date: '2026-05-14', price: 178.2 },
		{ date: '2026-06-14', price: 184.1 },
		{ date: '2026-07-14', price: 180.5 },
		{ date: '2026-08-14', price: 177.3 },
		{ date: '2026-09-14', price: 178.52 }
	] as const;
</script>

<svelte:head><title>Charts B — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Charts B</h1>
<p class="mt-2 text-sm text-neutral-500">
	Sankey, treemap, candlestick, composition, funnel, liquidity, bump, order book and both
	calendars — ported from the React previews.
</p>

<div class="mt-10 flex flex-col gap-14">
	<section>
		<h2 class="mb-4 text-sm font-medium">Sankey chart</h2>
		<div class="flex gap-2">
			{#each ['q2', 'q3'] as q (q)}
				<button
					type="button"
					aria-pressed={sankeyQuarter === q}
					onclick={() => (sankeyQuarter = q as keyof typeof sankeyQuarters)}
					class={sankeyQuarter === q
						? 'rounded-full bg-foreground px-3 py-1 text-xs text-background'
						: 'rounded-full border border-border px-3 py-1 text-xs text-muted-foreground'}
				>
					{q.toUpperCase()}
				</button>
			{/each}
		</div>
		<div class="mt-4 w-full max-w-3xl">
			<SankeyChart
				nodes={sankeyNodes}
				links={sankeyQuarters[sankeyQuarter]}
				formatValue={usdM}
				label={`Income statement, ${sankeyQuarter.toUpperCase()}`}
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Treemap</h2>
		<div class="w-full max-w-2xl">
			<Treemap data={treemapData} label="Portfolio allocation" formatValue={treemapFormat} />
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Candlestick chart</h2>
		<div class="w-full max-w-3xl">
			<CandlestickChart
				candles={staticCandles}
				lastPrice={staticCandles.at(-1)?.close}
				label="Simulated ETH / USD, 5 minute candles"
				formatPrice={(value) =>
					value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Composition chart</h2>
		<div class="w-full space-y-10">
			<CompositionChart
				series={compSeries}
				periods={compPeriods}
				label="Illustrative acquisition channel shares"
				formatValue={(value) => `${value.toLocaleString('en')} visits`}
			/>
			<div class="border-t border-border pt-10">
				<CompositionChart
					view="area"
					series={compSeries}
					periods={compPeriods}
					label="Illustrative acquisition channel shares"
					formatValue={(value) => `${value.toLocaleString('en')} visits`}
				/>
			</div>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Funnel chart</h2>
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => (funnelCohort = (funnelCohort + 1) % funnelCohorts.length)}
				class="rounded-full border border-border px-3 py-1 text-xs"
			>
				Next cohort
			</button>
			{#each ['vertical', 'horizontal'] as dir (dir)}
				<button
					type="button"
					aria-pressed={funnelDirection === dir}
					onclick={() => (funnelDirection = dir as 'vertical' | 'horizontal')}
					class={funnelDirection === dir
						? 'rounded-full bg-foreground px-3 py-1 text-xs text-background'
						: 'rounded-full border border-border px-3 py-1 text-xs text-muted-foreground'}
				>
					{dir}
				</button>
			{/each}
		</div>
		<div class="mt-4 w-full">
			<FunnelChart
				direction={funnelDirection}
				stages={funnelLabels.map((label, index) => ({
					id: label,
					label,
					value: funnelCohorts[funnelCohort][index]
				}))}
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Liquidity heatmap</h2>
		<button
			type="button"
			onclick={() => liqPhase++}
			class="rounded-full border border-border px-3 py-1 text-xs"
		>
			Resimulate
		</button>
		<div class="mt-4 w-full">
			<LiquidityHeatmap
				snapshots={liqSnaps}
				maxSize={2400}
				unit="SOL"
				formatPrice={(price) => `$${price.toFixed(2)}`}
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Bump chart</h2>
		<button
			type="button"
			onclick={shuffleBump}
			class="rounded-full border border-border px-3 py-1 text-xs"
		>
			Shuffle rankings
		</button>
		<div class="mt-4 w-full">
			<BumpChart
				series={bumpSeries}
				periods={bumpPeriods}
				label="Illustrative product rankings, April to September"
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Order book</h2>
		<button
			type="button"
			onclick={() => obTick++}
			class="rounded-full border border-border px-3 py-1 text-xs"
		>
			Step
		</button>
		<div class="mt-4 w-full max-w-[520px]">
			<OrderBook
				bids={obBook.bids}
				asks={obBook.asks}
				baseSymbol="SOL"
				quoteSymbol="USD"
				label="Simulated SOL / USD order book"
				onLevelSelect={(level) => (obSelected = level.price)}
			/>
			<p aria-live="polite" class="px-1 pt-3 text-xs text-muted-foreground">
				{obSelected === null
					? 'Click a price to use it, for example in an order ticket.'
					: `Selected ${obSelected.toFixed(2)} USD`}
			</p>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Heat calendar</h2>
		<HeatCalendar unit="commits" weeks={16} maxCount={14} values={heatValues} />
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Returns calendar</h2>
		<ReturnsCalendar years={returnsYears} returns={returnsData} />
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Volume profile</h2>
		<div class="w-full max-w-xl">
			<VolumeProfile
				data={vpData}
				label="BTC volume profile"
				unit="BTC"
				formatPrice={(price) =>
					price.toLocaleString('en-US', {
						style: 'currency',
						currency: 'USD',
						maximumFractionDigits: 0
					})}
				formatVolume={(volume) =>
					volume.toLocaleString('en-US', { maximumFractionDigits: 2 })}
			/>
		</div>
	</section>

	<section>
		<h2 class="mb-4 text-sm font-medium">Price target fan</h2>
		<PriceTargetFan
			current={178.52}
			history={[...fanHistory]}
			targets={[
				{ key: 'High', price: 232, analysts: 9 },
				{ key: 'Mean', price: 205, analysts: 34 },
				{ key: 'Low', price: 168, analysts: 6 }
			]}
			dates={{ horizon: 'Sep 2027' }}
		/>
	</section>
</div>
