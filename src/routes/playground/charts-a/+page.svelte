<script lang="ts">
	import BarChart from '$lib/components/charts/bar-chart.svelte';
	import DonutChart from '$lib/components/charts/donut-chart.svelte';
	import DonutChartCenter from '$lib/components/charts/donut-chart/center.svelte';
	import DonutChartLegend from '$lib/components/charts/donut-chart/legend.svelte';
	import DonutChartPlot from '$lib/components/charts/donut-chart/plot.svelte';
	import LineChart from '$lib/components/charts/line-chart.svelte';
	import Sparkline from '$lib/components/charts/sparkline.svelte';
	import StatusBar from '$lib/components/charts/status-bar.svelte';
	import { STATUS_BAR_STATUSES } from '$lib/components/charts/status-bar/context.svelte';
	import StatusBarLegend from '$lib/components/charts/status-bar/legend.svelte';
	import StatusBarPlot from '$lib/components/charts/status-bar/plot.svelte';
	import StatusBarTooltip from '$lib/components/charts/status-bar/tooltip.svelte';
	import { cn } from '$lib/utils';
	import type { BarChartSeries } from '$lib/components/charts/bar-chart.svelte';
	import type { LineChartSeries } from '$lib/components/charts/line-chart.svelte';
	import type { DonutSegment } from '$lib/components/charts/donut-chart.svelte';
	import type { StatusBarDatum } from '$lib/components/charts/status-bar.svelte';

	const btn =
		'inline-flex h-8 items-center rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40';
	const btnActive = 'bg-muted text-foreground';

	// Illustrative sparkline metrics. A seeded generator keeps server and
	// client markup identical; "Add sample" shifts each window like a live feed.
	function walk(seed: number, length: number, start: number, drift: number, noise: number) {
		let state = seed;
		let value = start;
		return Array.from({ length }, () => {
			state = (state * 16807) % 2147483647;
			value = Math.max(0, value + drift + (state / 2147483647 - 0.5) * noise);
			return Math.round(value * 100) / 100;
		});
	}
	const days = Array.from({ length: 60 }, (_, i) =>
		new Date(Date.UTC(2026, 8, 1 + i)).toLocaleDateString('en', {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		})
	);
	const WINDOW = 30;
	const revenue = walk(14, 60, 42, 0.6, 7);
	const users = walk(49, 60, 1800, 4, 160);
	const errors = walk(49, 60, 2.4, -0.03, 0.5);
	const money = (value: number) => `$${value.toFixed(1)}K`;
	const userFmt = (value: number) => Math.round(value).toLocaleString('en');
	const errFmt = (value: number) => `${value.toFixed(2)}%`;

	let sparkOffset = $state(0);
	const slice = <T,>(values: readonly T[]) => values.slice(sparkOffset, sparkOffset + WINDOW);
	const sparkCards = $derived([
		{
			id: 'revenue',
			title: 'Revenue',
			value: money(slice(revenue).at(-1) ?? 0),
			data: slice(revenue),
			color: '#2563eb',
			format: money
		},
		{
			id: 'users',
			title: 'Active users',
			value: userFmt(slice(users).at(-1) ?? 0),
			data: slice(users),
			color: '#0d9488',
			format: userFmt
		},
		{
			id: 'errors',
			title: 'Error rate',
			value: errFmt(slice(errors).at(-1) ?? 0),
			data: slice(errors),
			color: '#e11d48',
			format: errFmt,
			invertDelta: true
		}
	]);

	// Line chart demo data.
	const months = [
		'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
		'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
	];
	function makeLineSeries(seed: number): LineChartSeries[] {
		let state = seed;
		const random = () => {
			state = (state * 16807) % 2147483647;
			return state / 2147483647;
		};
		const line = (start: number, drift: number) => {
			let value = start;
			return months.map(() => {
				value = Math.max(4, value + drift + (random() - 0.45) * 9);
				return Math.round(value * 10) / 10;
			});
		};
		return [
			{ id: 'this-year', name: 'This year', color: '#2563eb', values: line(38, 2.4) },
			{ id: 'last-year', name: 'Last year', color: '#a1a1aa', values: line(32, 1.2) },
			{ id: 'target', name: 'Target', color: '#0d9488', values: months.map((_, i) => 36 + i * 2.5) }
		];
	}
	let lineVariant = $state<'line' | 'area'>('area');
	let lineSeed = $state(7);
	let lineLoading = $state(false);
	const lineSeries = $derived(makeLineSeries(lineSeed));
	$effect(() => {
		if (!lineLoading) return;
		const timer = setTimeout(() => {
			lineSeed = (lineSeed * 48271) % 2147483647;
			lineLoading = false;
		}, 1800);
		return () => clearTimeout(timer);
	});

	// Bar chart demo data.
	const regions = [
		'North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East', 'Africa'
	];
	function makeBarSeries(seed: number): BarChartSeries[] {
		let state = seed;
		const random = () => {
			state = (state * 16807) % 2147483647;
			return state / 2147483647;
		};
		const scale = [1, 0.85, 0.7, 0.4, 0.3, 0.2];
		const row = (base: number) =>
			regions.map((_, i) => Math.round(base * scale[i] * (0.55 + random())));
		return [
			{ id: 'subscriptions', name: 'Subscriptions', color: '#2563eb', values: row(120) },
			{ id: 'services', name: 'Services', color: '#38bdf8', values: row(70) },
			{ id: 'marketplace', name: 'Marketplace', color: '#0d9488', values: row(45) }
		];
	}
	let barLayout = $state<'grouped' | 'stacked'>('grouped');
	let barOrientation = $state<'vertical' | 'horizontal'>('vertical');
	let barSorted = $state(false);
	let barSeed = $state(11);
	const barSeries = $derived(makeBarSeries(barSeed));

	// Donut demo data.
	const SEGMENTS: DonutSegment[] = [
		{ id: 'team', name: 'Team', value: 42_900, color: '#2563eb' },
		{ id: 'business', name: 'Business', value: 31_250, color: '#38bdf8' },
		{ id: 'enterprise', name: 'Enterprise', value: 22_600, color: '#0d9488' },
		{ id: 'starter', name: 'Starter', value: 18_400, color: '#fbbf24' }
	];
	const usd = (value: number) =>
		value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
	let donutSelected = $state<string | null>(null);

	// Status bar demo data.
	const history: readonly StatusBarDatum[] = Array.from({ length: 48 }, (_, i) => {
		const date = new Date(Date.UTC(2026, 7, 21 + i));
		return {
			id: date.toISOString().slice(0, 10),
			label: date.toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
			status: i === 8 ? 'degraded' : 'operational',
			description: i === 8 ? 'Elevated response times for 12 minutes.' : 'All checks passed.'
		};
	});
	const website = history.map((datum) => ({
		...datum,
		status: 'operational',
		description: 'All checks passed.'
	}));
	const statuses = STATUS_BAR_STATUSES.slice(0, 3);
	let incident = $state(false);
	let replay = $state(0);
	const apiData = $derived(
		history.map((datum, i) =>
			incident && i >= 45
				? {
						...datum,
						status: i === 46 ? 'outage' : 'degraded',
						description: i === 46 ? 'Requests failed for 4 minutes.' : 'Elevated response times.'
					}
				: datum
		)
	);
</script>

{#snippet totalCaption()}
	Monthly revenue
{/snippet}

<svelte:head><title>Charts — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Charts</h1>
<p class="mt-2 text-sm text-neutral-500">Sparkline, line, bar, donut and status bar demos.</p>

<div class="mt-10 flex max-w-3xl flex-col gap-14">
	<section class="space-y-6">
		<h2 class="text-base font-semibold">Sparkline</h2>
		<div class="flex items-center justify-between gap-3">
			<span class="text-sm text-muted-foreground">Last 30 days, demo data</span>
			<button
				type="button"
				class={btn}
				disabled={sparkOffset >= days.length - WINDOW}
				onclick={() => (sparkOffset = Math.min(days.length - WINDOW, sparkOffset + 1))}
			>
				Add sample
			</button>
		</div>
		<div class="grid gap-3 sm:grid-cols-3">
			{#each sparkCards as card (card.id)}
				<div class="space-y-3 rounded-2xl border border-border bg-card p-4">
					<div class="flex items-baseline justify-between gap-2">
						<span class="text-xs text-muted-foreground">{card.title}</span>
						<span class="font-mono text-sm font-medium tabular-nums">{card.value}</span>
					</div>
					<Sparkline
						data={card.data}
						labels={slice(days)}
						label="{card.title}, last 30 days"
						variant="area"
						color={card.color}
						height={40}
						showDelta
						invertDelta={'invertDelta' in card}
						formatValue={card.format}
					/>
				</div>
			{/each}
		</div>
		<div class="rounded-2xl border border-border bg-card p-4">
			<p class="mb-3 text-xs text-muted-foreground">
				Interactive: hover, drag or use the arrow keys
			</p>
			<Sparkline
				data={slice(users)}
				labels={slice(days)}
				label="Active users, last 30 days"
				color="#0d9488"
				height={48}
				strokeWidth={2}
				interactive
				formatValue={userFmt}
			/>
		</div>
	</section>

	<section class="space-y-5">
		<h2 class="text-base font-semibold">Line chart</h2>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="space-y-1">
				<p class="text-sm font-medium">Monthly revenue</p>
				<p class="text-xs text-muted-foreground">Demo data, in thousands of dollars</p>
			</div>
			<div class="flex items-center gap-2">
				<button
					type="button"
					class={cn(btn, lineVariant === 'line' && btnActive)}
					aria-pressed={lineVariant === 'line'}
					onclick={() => (lineVariant = 'line')}
				>
					Line
				</button>
				<button
					type="button"
					class={cn(btn, lineVariant === 'area' && btnActive)}
					aria-pressed={lineVariant === 'area'}
					onclick={() => (lineVariant = 'area')}
				>
					Area
				</button>
				<button
					type="button"
					class={btn}
					disabled={lineLoading}
					onclick={() => (lineSeed = (lineSeed * 48271) % 2147483647)}
				>
					New data
				</button>
				<button type="button" class={btn} disabled={lineLoading} onclick={() => (lineLoading = true)}>
					Reload
				</button>
			</div>
		</div>
		<LineChart
			series={lineSeries}
			categories={months}
			variant={lineVariant}
			status={lineLoading ? 'loading' : 'ready'}
			label="Illustrative monthly revenue"
			formatValue={(value) => `$${value.toFixed(1)}K`}
			formatTick={(value) => (value === 0 ? '$0' : `$${value}K`)}
		/>
	</section>

	<section class="space-y-5">
		<h2 class="text-base font-semibold">Bar chart</h2>
		<div class="space-y-3">
			<div class="space-y-1">
				<p class="text-sm font-medium">Revenue by region</p>
				<p class="text-xs text-muted-foreground">Demo data, in thousands of dollars</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					class={cn(btn, barLayout === 'grouped' && btnActive)}
					aria-pressed={barLayout === 'grouped'}
					onclick={() => (barLayout = 'grouped')}
				>
					Grouped
				</button>
				<button
					type="button"
					class={cn(btn, barLayout === 'stacked' && btnActive)}
					aria-pressed={barLayout === 'stacked'}
					onclick={() => (barLayout = 'stacked')}
				>
					Stacked
				</button>
				<button
					type="button"
					class={cn(btn, barOrientation === 'vertical' && btnActive)}
					aria-pressed={barOrientation === 'vertical'}
					onclick={() => (barOrientation = 'vertical')}
				>
					Vertical
				</button>
				<button
					type="button"
					class={cn(btn, barOrientation === 'horizontal' && btnActive)}
					aria-pressed={barOrientation === 'horizontal'}
					onclick={() => (barOrientation = 'horizontal')}
				>
					Horizontal
				</button>
				<button
					type="button"
					class={cn(btn, barSorted && btnActive)}
					aria-pressed={barSorted}
					onclick={() => (barSorted = !barSorted)}
				>
					Sort by total
				</button>
				<button
					type="button"
					class={btn}
					onclick={() => (barSeed = (barSeed * 48271) % 2147483647)}
				>
					New data
				</button>
			</div>
		</div>
		{#key barOrientation}
			<BarChart
				series={barSeries}
				categories={regions}
				layout={barLayout}
				orientation={barOrientation}
				sort={barSorted ? 'descending' : 'none'}
				label="Illustrative revenue by region"
				formatValue={(value) => `$${value}K`}
				formatTick={(value) => (value === 0 ? '$0' : `$${value}K`)}
			/>
		{/key}
	</section>

	<section class="max-w-xl space-y-3">
		<h2 class="text-base font-semibold">Donut chart</h2>
		<DonutChart
			segments={SEGMENTS}
			formatValue={usd}
			label="Monthly revenue by plan"
			selectedId={donutSelected}
			onSelect={(id) => (donutSelected = donutSelected === id ? null : id)}
		>
			<div class="grid items-center gap-6 sm:grid-cols-[minmax(0,15rem)_1fr]">
				<DonutChartPlot>
					<DonutChartCenter totalLabel={totalCaption} />
				</DonutChartPlot>
				<DonutChartLegend />
			</div>
		</DonutChart>
		<p aria-live="polite" class="px-1 text-xs text-muted-foreground">
			{donutSelected
				? `Filtering by ${SEGMENTS.find((segment) => segment.id === donutSelected)?.name}`
				: 'Select a plan to filter'}
		</p>
	</section>

	<section class="max-w-2xl space-y-6">
		<h2 class="text-base font-semibold">Status bar</h2>
		{#key replay}
			<div class="space-y-6">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<span class="text-sm text-muted-foreground">48 days of status</span>
					<div class="flex gap-1">
						<button type="button" class={btn} onclick={() => replay++}>Replay</button>
						<button type="button" class={btn} onclick={() => (incident = !incident)}>
							{incident ? 'Resolve incident' : 'Simulate incident'}
						</button>
					</div>
				</div>
				<StatusBar data={apiData} statuses={statuses} label="API status">
					<div class="flex items-center justify-between text-sm">
						<span class="font-medium">API</span>
						<span class="text-muted-foreground">{incident ? 'Degraded' : 'Operational'}</span>
					</div>
					<StatusBarPlot />
					<StatusBarTooltip />
				</StatusBar>
				<StatusBar data={website} statuses={statuses} label="Website status" class="border-t border-border pt-6">
					<div class="flex items-center justify-between text-sm">
						<span class="font-medium">Website</span>
						<span class="text-muted-foreground">Operational</span>
					</div>
					<StatusBarPlot />
					<StatusBarTooltip />
					<StatusBarLegend class="pt-2" />
				</StatusBar>
			</div>
		{/key}
	</section>
</div>
