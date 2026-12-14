<script lang="ts">
	const SLUGS = new Set(['bump-chart', 'candlestick-chart', 'composition-chart', 'funnel-chart', 'heat-calendar', 'liquidity-heatmap', 'order-book', 'price-target-fan', 'returns-calendar', 'sankey-chart', 'treemap', 'volume-profile', 'xy']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => { matched = SLUGS.has(slug); });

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
	import Sparkline from '$lib/components/charts/sparkline.svelte';
	import Treemap from '$lib/components/charts/treemap.svelte';
	import VolumeProfile from '$lib/components/charts/volume-profile.svelte';

	const bumpPeriods = ['Apr', 'May', 'Jun', 'Jul'];
	const bumpSeries = [
		{ id: 'studio', name: 'Studio', ranks: [4, 3, 2, 3], color: '#0285f7' },
		{ id: 'canvas', name: 'Canvas', ranks: [1, 1, 3, 2], color: '#0d9488' },
		{ id: 'layers', name: 'Layers', ranks: [3, 2, 1, 1], color: '#f59e0b' },
		{ id: 'orbit', name: 'Orbit', ranks: [2, 4, 4, 4], color: '#16a34a' }
	];

	const candleCloses = [2382, 2395, 2388, 2406, 2418, 2410, 2425, 2440, 2432, 2448, 2461, 2455];
	const candles = candleCloses.map((close, i) => {
		const open = candleCloses[i - 1] ?? 2376;
		const spread = 4 + Math.abs(Math.sin(i * 1.7)) * 6;
		return {
			id: `candle-${i}`,
			label: `12:${String(i * 5).padStart(2, '0')}`,
			open,
			close,
			high: Math.max(open, close) + spread,
			low: Math.min(open, close) - spread,
			volume: 180 + Math.abs(Math.sin(i * 0.6)) * 420
		};
	});

	const compPeriods = ['Aug 1', 'Aug 2', 'Aug 3', 'Aug 4', 'Aug 5', 'Aug 6', 'Aug 7', 'Aug 8'];
	const compSeries = [
		{ id: 'organic', name: 'Organic search', color: '#2563eb', values: [5500, 5800, 5400, 6100, 5900, 6400, 6200, 6600] },
		{ id: 'direct', name: 'Direct', color: '#38bdf8', values: [2900, 3100, 3000, 3300, 3200, 3500, 3400, 3600] },
		{ id: 'referral', name: 'Referrals', color: '#0d9488', values: [1200, 1400, 1300, 1500, 1600, 1700, 1650, 1800] },
		{ id: 'social', name: 'Social', color: '#fbbf24', values: [1400, 1500, 1700, 1600, 1900, 2000, 2100, 2200] }
	];

	const funnelStages = [
		{ id: 'visitors', label: 'Visitors', value: 24000 },
		{ id: 'signed-up', label: 'Signed up', value: 15600 },
		{ id: 'activated', label: 'Activated', value: 10800 },
		{ id: 'subscribed', label: 'Subscribed', value: 4320 }
	];

	const heatValues = Array.from({ length: 12 }, (_, w) =>
		Array.from({ length: 7 }, (_, d) => {
			const s = Math.sin(w * 12.9898 + d * 78.233) * 43758.5453;
			const r = s - Math.floor(s);
			return d >= 5 ? Math.max(0, r - 0.55) * 1.4 : r;
		})
	);

	const liqSnapshots = Array.from({ length: 12 }, (_, time) => ({
		id: `minute-${time}`,
		label: `14:${String(time * 2).padStart(2, '0')}`,
		price: 245.5 + Math.sin(time * 0.27) * 1.2 + time * 0.035,
		levels: Array.from({ length: 10 }, (_, row) => {
			const shelf =
				Math.exp(-((row - 2 - Math.sin(time * 0.18) * 0.7) ** 2) / 0.8) +
				Math.exp(-((row - 7 + Math.cos(time * 0.15) * 0.8) ** 2) / 1.2);
			const noise = (Math.sin(row * 12.9 + time * 7.3) + 1) / 2;
			return {
				price: 250 - row * 0.5,
				size: Math.round(90 + noise * 350 + shelf * (1500 + Math.sin(time * 0.3) * 450))
			};
		})
	}));

	const orderAsks = [
		{ price: 246.0, size: 284 },
		{ price: 246.15, size: 574 },
		{ price: 246.3, size: 363 },
		{ price: 246.45, size: 278 },
		{ price: 246.6, size: 612 },
		{ price: 246.75, size: 740 }
	];
	const orderBids = [
		{ price: 245.7, size: 194 },
		{ price: 245.55, size: 543 },
		{ price: 245.4, size: 314 },
		{ price: 245.25, size: 592 },
		{ price: 245.1, size: 715 },
		{ price: 244.95, size: 744 }
	];

	const fanHistory = [
		{ date: '2025-09-14', price: 158.4 },
		{ date: '2025-12-14', price: 173.1 },
		{ date: '2026-03-14', price: 175.8 },
		{ date: '2026-06-14', price: 184.1 },
		{ date: '2026-09-14', price: 178.52 }
	];

	const returnsYears = [2024, 2025];
	const returnsData = [
		[1.2, -0.8, 2.4, 3.1, -1.5, 0.9, 2.0, -2.3, 1.8, 2.6, -0.6, 1.4],
		[-1.8, 0.7, -2.1, 1.3, 2.9, -0.9, 1.6, -1.2, 3.4, -2.0, 0.8, 1.9]
	];

	const sankeyNodes = [
		{ id: 'subscriptions', label: 'Subscriptions', color: '#2563eb' },
		{ id: 'services', label: 'Services', color: '#38bdf8' },
		{ id: 'revenue', label: 'Revenue', color: '#64748b' },
		{ id: 'cost', label: 'Cost of revenue', color: '#e11d48' },
		{ id: 'gross', label: 'Gross profit', color: '#0d9488' },
		{ id: 'rnd', label: 'R&D', color: '#f59e0b' },
		{ id: 'operating', label: 'Operating profit', color: '#16a34a' }
	];
	const sankeyLinks = [
		{ source: 'subscriptions', target: 'revenue', value: 50 },
		{ source: 'services', target: 'revenue', value: 30 },
		{ source: 'revenue', target: 'cost', value: 25 },
		{ source: 'revenue', target: 'gross', value: 55 },
		{ source: 'gross', target: 'rnd', value: 20 },
		{ source: 'gross', target: 'operating', value: 35 }
	];
	const usdM = (value: number) => `$${value.toLocaleString('en-US')}M`;

	const treemapData = [
		{
			id: 'technology',
			label: 'Technology',
			color: '#3454b5',
			children: [
				{ id: 'AAPL', label: 'AAPL', value: 210000 },
				{ id: 'MSFT', label: 'MSFT', value: 190000 }
			]
		},
		{
			id: 'healthcare',
			label: 'Healthcare',
			color: '#087e6c',
			children: [
				{ id: 'LLY', label: 'LLY', value: 128000 },
				{ id: 'UNH', label: 'UNH', value: 85000 }
			]
		},
		{
			id: 'finance',
			label: 'Finance',
			color: '#7c3db5',
			children: [
				{ id: 'JPM', label: 'JPM', value: 95000 },
				{ id: 'BAC', label: 'BAC', value: 74000 }
			]
		}
	];
	const treemapFormat = (value: number) =>
		value.toLocaleString('en-US', {
			style: 'currency',
			currency: 'USD',
			notation: 'compact',
			maximumFractionDigits: 1
		});

	const vpVolumes = [52, 96, 172, 241, 278, 225, 146, 79, 42, 22];
	const vpData = vpVolumes.map((volume, i) => ({
		id: `price-${64000 + i * 100}`,
		priceLow: 64000 + i * 100,
		priceHigh: 64100 + i * 100,
		volume
	}));

	const sparkData = [42, 45, 43, 48, 46, 52, 50, 55, 53, 58];
	const sparkLabels = ['Aug 1', 'Aug 2', 'Aug 3', 'Aug 4', 'Aug 5', 'Aug 6', 'Aug 7', 'Aug 8', 'Aug 9', 'Aug 10'];
</script>

{#if slug === 'bump-chart'}
	<div class="w-full max-w-lg">
		<BumpChart series={bumpSeries} periods={bumpPeriods} label="Illustrative product rankings, April to July" />
	</div>
{:else if slug === 'candlestick-chart'}
	<div class="w-full max-w-lg">
		<CandlestickChart
			candles={candles}
			lastPrice={candles.at(-1)?.close}
			label="Simulated ETH / USD, 5 minute candles"
			formatPrice={(value) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
		/>
	</div>
{:else if slug === 'composition-chart'}
	<div class="w-full max-w-lg">
		<CompositionChart
			series={compSeries}
			periods={compPeriods}
			label="Illustrative acquisition channel shares"
			formatValue={(value) => `${value.toLocaleString('en')} visits`}
		/>
	</div>
{:else if slug === 'funnel-chart'}
	<div class="w-full max-w-lg">
		<FunnelChart stages={funnelStages} />
	</div>
{:else if slug === 'heat-calendar'}
	<div class="w-full max-w-lg">
		<HeatCalendar unit="commits" weeks={12} maxCount={14} values={heatValues} />
	</div>
{:else if slug === 'liquidity-heatmap'}
	<div class="w-full max-w-lg">
		<LiquidityHeatmap
			snapshots={liqSnapshots}
			maxSize={2400}
			unit="SOL"
			formatPrice={(price) => `$${price.toFixed(2)}`}
		/>
	</div>
{:else if slug === 'order-book'}
	<div class="w-full max-w-lg">
		<OrderBook bids={orderBids} asks={orderAsks} baseSymbol="SOL" quoteSymbol="USD" label="Simulated SOL / USD order book" />
	</div>
{:else if slug === 'price-target-fan'}
	<div class="w-full max-w-lg">
		<PriceTargetFan
			current={178.52}
			history={fanHistory}
			targets={[
				{ key: 'High', price: 232, analysts: 9 },
				{ key: 'Mean', price: 205, analysts: 34 },
				{ key: 'Low', price: 168, analysts: 6 }
			]}
			dates={{ horizon: 'Sep 2027' }}
		/>
	</div>
{:else if slug === 'returns-calendar'}
	<div class="w-full max-w-lg">
		<ReturnsCalendar years={returnsYears} returns={returnsData} />
	</div>
{:else if slug === 'sankey-chart'}
	<div class="w-full max-w-lg">
		<SankeyChart nodes={sankeyNodes} links={sankeyLinks} formatValue={usdM} label="Income statement, Q3" />
	</div>
{:else if slug === 'treemap'}
	<div class="w-full max-w-lg">
		<Treemap data={treemapData} label="Portfolio allocation" formatValue={treemapFormat} />
	</div>
{:else if slug === 'volume-profile'}
	<div class="w-full max-w-lg">
		<VolumeProfile
			data={vpData}
			label="BTC volume profile"
			unit="BTC"
			formatPrice={(price) => price.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
			formatVolume={(volume) => volume.toLocaleString('en-US', { maximumFractionDigits: 2 })}
		/>
	</div>
{:else if slug === 'xy'}
	<div class="w-full max-w-sm">
		<Sparkline
			data={sparkData}
			labels={sparkLabels}
			label="Revenue, last 10 days"
			variant="area"
			color="#2563eb"
			height={48}
			showDelta
			interactive
			formatValue={(value) => `$${value.toFixed(1)}K`}
		/>
	</div>
{/if}
