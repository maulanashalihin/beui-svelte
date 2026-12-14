<script lang="ts">
	import { Bell, CheckCircle2, GitPullRequest, MessageCircle } from 'lucide-svelte';
	import ColorPicker from '$lib/components/motion/color-picker/root.svelte';
	import ColorPickerArea from '$lib/components/motion/color-picker/area.svelte';
	import ColorPickerAlpha from '$lib/components/motion/color-picker/alpha.svelte';
	import ColorPickerChannels from '$lib/components/motion/color-picker/channels.svelte';
	import ColorPickerContent from '$lib/components/motion/color-picker/content.svelte';
	import ColorPickerEyeDropper from '$lib/components/motion/color-picker/eye-dropper.svelte';
	import ColorPickerHexInput from '$lib/components/motion/color-picker/hex-input.svelte';
	import ColorPickerHue from '$lib/components/motion/color-picker/hue.svelte';
	import ColorPickerPreset from '$lib/components/motion/color-picker/preset.svelte';
	import ColorPickerPresets from '$lib/components/motion/color-picker/presets.svelte';
	import ColorPickerSwatch from '$lib/components/motion/color-picker/swatch.svelte';
	import ColorPickerTrigger from '$lib/components/motion/color-picker/trigger.svelte';
	import CylinderCarousel from '$lib/components/motion/cylinder-carousel.svelte';
	import PullToRefresh from '$lib/components/motion/pull-to-refresh.svelte';
	import DateRangePicker from '$lib/components/motion/date-range-picker/root.svelte';
	import DateRangePickerCalendar from '$lib/components/motion/date-range-picker/calendar.svelte';
	import DateRangePickerClear from '$lib/components/motion/date-range-picker/clear.svelte';
	import DateRangePickerContent from '$lib/components/motion/date-range-picker/content.svelte';
	import DateRangePickerDropdown from '$lib/components/motion/date-range-picker/dropdown.svelte';
	import DateRangePickerFooter from '$lib/components/motion/date-range-picker/footer.svelte';
	import DateRangePickerGrid from '$lib/components/motion/date-range-picker/grid.svelte';
	import DateRangePickerHeader from '$lib/components/motion/date-range-picker/header.svelte';
	import DateRangePickerSelection from '$lib/components/motion/date-range-picker/selection.svelte';
	import DateRangePickerTrigger from '$lib/components/motion/date-range-picker/trigger.svelte';
	import type { DateRange } from '$lib/components/motion/date-range-picker/types';

	// --- Color picker -------------------------------------------------------
	const FORMATS = ['hex', 'rgb', 'hsl'] as const;
	type Format = (typeof FORMATS)[number];
	const PRESETS = [
		{ value: '#3478f6', label: 'Blue' },
		{ value: '#3fb1d8', label: 'Cyan' },
		{ value: '#e66aa4', label: 'Pink' },
		{ value: '#e55656', label: 'Red' },
		{ value: '#ed9141', label: 'Orange' },
		{ value: '#e5b63c', label: 'Amber' },
		{ value: '#65a65a', label: 'Green' },
		{ value: '#169d83', label: 'Teal' }
	];
	let color = $state('#3478f6');
	let format = $state<Format>('hex');

	// --- Cylinder carousel --------------------------------------------------
	const SLIDES = [
		{ name: 'Dithering', bg: 'linear-gradient(135deg,#1a1030,#b98cff)' },
		{ name: 'Metaballs', bg: 'radial-gradient(circle at 35% 35%,#e8e8ef,#8a8a9a 55%,#1a1a22)' },
		{ name: 'Warp', bg: 'conic-gradient(from 40deg,#c8ff00,#3a5a00,#c8ff00,#88bb00)' },
		{ name: 'God rays', bg: 'linear-gradient(160deg,#6a7bff,#00114d)' },
		{ name: 'Swirl', bg: 'radial-gradient(circle at 60% 40%,#ffd1a8,#ff6a3d 60%,#b31a57)' },
		{ name: 'Mesh', bg: 'linear-gradient(120deg,#e0eaff 0%,#241d9a 55%,#f75092)' },
		{ name: 'Voronoi', bg: 'linear-gradient(135deg,#ff8247,#ffe53d)' },
		{ name: 'Neuro noise', bg: 'linear-gradient(150deg,#ffffff,#47a6ff 55%,#000000)' }
	];
	let carouselVariant = $state<'concave' | 'convex'>('concave');
	let slideIndex = $state(0);

	// --- Pull to refresh ------------------------------------------------------
	const initialUpdates = [
		{ id: 1, icon: GitPullRequest, title: 'Motion review approved', detail: 'The pull request is ready to merge.', time: '4m' },
		{ id: 2, icon: MessageCircle, title: 'New component feedback', detail: 'The spring feels much closer to native now.', time: '18m' },
		{ id: 3, icon: CheckCircle2, title: 'Registry checks passed', detail: 'All component files resolved successfully.', time: '31m' },
		{ id: 4, icon: Bell, title: 'Preview deployed', detail: 'The latest build is ready to inspect.', time: '1h' },
		{ id: 5, icon: MessageCircle, title: 'Docs comment resolved', detail: 'The usage example now covers async refreshes.', time: '2h' }
	] as const;
	let refreshCount = $state(0);
	let latestUpdate = $state<number | null>(null);
	const updates = $derived(
		latestUpdate
			? [
					{ id: latestUpdate, icon: Bell, title: 'You’re all caught up', detail: 'The activity feed was refreshed just now.', time: 'now' },
					...initialUpdates
				]
			: initialUpdates
	);

	// --- Date range ---------------------------------------------------------
	const period = (() => {
		const now = new Date();
		const date = (daysAgo: number) => {
			const day = new Date(now);
			day.setDate(day.getDate() - daysAgo);
			return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
		};
		return { today: date(0), weekStart: date(6) };
	})();
	let singleValue = $state<DateRange | null>({ from: period.today });
	let rangeValue = $state<DateRange | null>({ from: period.weekStart, to: period.today });
</script>

<svelte:head><title>Pickers — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Pickers</h1>
<p class="mt-2 text-sm text-neutral-500">
	Color picker, cylinder carousel, pull-to-refresh and date range — drag, scroll or use arrow
	keys where they apply.
</p>

<section class="mt-10">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Color picker</h2>
	<div class="mt-4 flex min-h-[460px] w-full justify-center pt-2">
		<ColorPicker aria-label="Brand color" bind:value={color}>
			<ColorPickerTrigger />
			<ColorPickerContent aria-label="Brand color">
				<ColorPickerArea />
				<div class="flex items-center gap-3">
					<ColorPickerEyeDropper />
					<div class="flex flex-1 flex-col gap-3">
						<ColorPickerHue />
						<ColorPickerAlpha />
					</div>
				</div>
				<div class="flex items-start gap-1.5">
					<button
						type="button"
						onclick={() =>
							(format = FORMATS[(FORMATS.indexOf(format) + 1) % FORMATS.length])}
						aria-label={`Format ${format.toUpperCase()}, switch to ${FORMATS[(FORMATS.indexOf(format) + 1) % FORMATS.length].toUpperCase()}`}
						class="relative inline-flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						{format.toUpperCase()}
					</button>
					{#if format === 'hex'}
						<ColorPickerHexInput />
					{:else}
						<ColorPickerChannels format={format} />
					{/if}
					{#if format === 'hex'}
						<ColorPickerSwatch />
					{/if}
				</div>
				<ColorPickerPresets aria-label="Presets" class="justify-between px-0.5 pt-1">
					{#each PRESETS as preset (preset.value)}
						<ColorPickerPreset value={preset.value} label={preset.label} />
					{/each}
				</ColorPickerPresets>
			</ColorPickerContent>
		</ColorPicker>
	</div>
	<p class="text-center text-xs text-neutral-500">Current: <span class="font-mono">{color}</span></p>
</section>

<section class="mt-14">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Cylinder carousel</h2>
	<div class="mt-4 flex w-full flex-col items-center gap-4 p-6">
		<div class="flex gap-1 rounded-full border border-border bg-background p-1">
			{#each ['concave', 'convex'] as v (v)}
				<button
					type="button"
					aria-pressed={carouselVariant === v}
					onclick={() => (carouselVariant = v as 'concave' | 'convex')}
					class="rounded-full px-3.5 py-1.5 text-xs font-medium {carouselVariant === v
						? 'bg-foreground text-background'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{v === 'concave' ? 'Concave' : 'Convex'}
				</button>
			{/each}
		</div>
		<!-- clip-path (not overflow) so the rounded corner also clips the
		     GPU-composited balls -->
		<div class="w-full rounded-3xl border border-border/60 bg-muted/20 py-6 [clip-path:inset(0_round_1.5rem)]">
			<CylinderCarousel
				itemCount={SLIDES.length}
				variant={carouselVariant}
				itemSize={230}
				height={310}
				onIndexChange={(i) => (slideIndex = i)}
				class="w-full"
			>
				{#snippet children({ index }: { index: number })}
					<div
						class="flex h-full w-full items-end justify-center overflow-hidden rounded-full border border-border/40 pb-5"
						style="background: {SLIDES[index].bg};"
					>
						<span class="rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
							{SLIDES[index].name}
						</span>
					</div>
				{/snippet}
			</CylinderCarousel>
		</div>
		<p class="text-xs text-muted-foreground">
			Drag, scroll or use arrow keys to roll — centered: {SLIDES[slideIndex].name}
		</p>
	</div>
</section>

<section class="mt-14">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Pull to refresh</h2>
	<div class="mt-4 flex min-h-[34rem] w-full items-center justify-center p-4">
		<div class="w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-background shadow-2xl">
			<PullToRefresh
				aria-label="Activity feed"
				class="h-[30rem]"
				onRefresh={async () => {
					await new Promise((resolve) => setTimeout(resolve, 900));
					refreshCount += 1;
					latestUpdate = Date.now();
				}}
			>
				<header class="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/90 px-5 py-4 backdrop-blur-md">
					<div>
						<p class="font-medium text-foreground">Activity</p>
						<p class="text-xs text-muted-foreground">Pull down to check for updates</p>
					</div>
					<span class="rounded-full bg-muted px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
						{refreshCount ? `${refreshCount} refreshed` : 'live'}
					</span>
				</header>

				<div class="divide-y divide-border px-2 pb-3">
					{#each updates as update (update.id)}
						<article class="flex gap-3 px-3 py-4">
							<div class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm">
								<update.icon class="h-4 w-4" />
							</div>
							<div class="min-w-0 flex-1">
								<div class="flex items-start justify-between gap-3">
									<p class="text-sm font-medium text-foreground">{update.title}</p>
									<span class="shrink-0 font-mono text-[11px] text-muted-foreground">{update.time}</span>
								</div>
								<p class="mt-1 text-xs leading-relaxed text-muted-foreground">{update.detail}</p>
							</div>
						</article>
					{/each}
				</div>
			</PullToRefresh>
		</div>
	</div>
</section>

<section class="mt-14">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Date range</h2>
	<div class="mt-4 flex flex-wrap items-start justify-center gap-3">
		<DateRangePickerDropdown
			mode="single"
			bind:value={singleValue}
			max={period.today}
			closeOnSelect
		/>
		<DateRangePicker
			label="Reporting period"
			defaultMonth={period.today}
			bind:value={rangeValue}
			max={period.today}
		>
			<DateRangePickerTrigger />
			<DateRangePickerContent>
				<DateRangePickerCalendar class="w-full rounded-none border-0">
					<DateRangePickerHeader />
					<DateRangePickerGrid />
					<DateRangePickerFooter>
						<div class="flex items-center justify-between gap-2">
							<DateRangePickerSelection />
							<DateRangePickerClear />
						</div>
					</DateRangePickerFooter>
				</DateRangePickerCalendar>
			</DateRangePickerContent>
		</DateRangePicker>
	</div>
	<p class="mt-3 text-center text-xs text-neutral-500 tabular-nums">
		Single: {singleValue?.from ?? '—'} · Range: {rangeValue
			? `${rangeValue.from} → ${rangeValue.to ?? '…'}`
			: '—'}
	</p>
</section>
