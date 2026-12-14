<script lang="ts">
	import { Heart } from 'lucide-svelte';
	import Timeline from '$lib/components/motion/timeline.svelte';
</script>

{#snippet gridMedia()}
	<div class="grid size-full grid-cols-3 gap-2 bg-muted/40 p-4">
		{#each Array.from({ length: 6 }) as _cell, i (i)}
			<div
				class="rounded-2xl border border-border bg-background"
				style="opacity: {1 - i * 0.1};"
			></div>
		{/each}
	</div>
{/snippet}

{#snippet phoneMedia()}
	<div class="flex size-full items-end justify-center bg-muted/40 pt-5">
		<div
			class="flex h-full w-1/2 flex-col gap-2 rounded-t-3xl border border-b-0 border-border bg-background p-3"
		>
			<div class="mx-auto h-1.5 w-8 rounded-full bg-foreground/15"></div>
			<div class="h-3 w-2/3 rounded-full bg-foreground/15"></div>
			<div class="h-16 rounded-xl bg-foreground/[0.06]"></div>
			<div class="h-2 w-full rounded-full bg-foreground/10"></div>
			<div class="h-2 w-2/5 rounded-full bg-foreground/10"></div>
		</div>
	</div>
{/snippet}

{#snippet syncMedia()}
	<div class="flex size-full items-center justify-center gap-3 bg-muted/40 p-5">
		<div class="flex h-full flex-1 flex-col gap-2 rounded-xl border border-border bg-background p-3">
			<div class="flex gap-1">
				<span class="size-1.5 rounded-full bg-foreground/20"></span>
				<span class="size-1.5 rounded-full bg-foreground/20"></span>
				<span class="size-1.5 rounded-full bg-foreground/20"></span>
			</div>
			<div class="h-2 w-3/4 rounded-full bg-foreground/15"></div>
			<div class="h-2 w-full rounded-full bg-foreground/10"></div>
			<div class="h-2 w-2/3 rounded-full bg-foreground/10"></div>
		</div>
		<div
			class="flex h-4/5 w-1/4 flex-col gap-2 rounded-2xl border border-border bg-background p-2"
		>
			<div class="h-2 w-3/4 rounded-full bg-foreground/15"></div>
			<div class="h-2 w-full rounded-full bg-foreground/10"></div>
			<div class="h-2 w-2/3 rounded-full bg-foreground/10"></div>
		</div>
	</div>
{/snippet}

{#snippet chartMedia(points: number[])}
	{@const max = Math.max(...points)}
	{@const path = points
		.map((p, i) => {
			const x = (i / (points.length - 1)) * 100;
			const y = 56 - (p / max) * 44;
			return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(' ')}
	<svg
		viewBox="0 0 100 64"
		preserveAspectRatio="none"
		class="size-full text-foreground"
		role="img"
		aria-label="Rising line chart"
	>
		<path d={`${path} L100 64 L0 64 Z`} class="fill-foreground/[0.06]"></path>
		<path
			d={path}
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			vector-effect="non-scaling-stroke"
		></path>
	</svg>
{/snippet}

{#snippet chartMediaSignups()}
	{@render chartMedia([4, 5, 4, 6, 5, 7, 6, 9, 8, 12, 11, 15])}
{/snippet}

{#snippet chartMediaRank()}
	{@render chartMedia([3, 4, 6, 5, 8, 9, 8, 11, 13, 12, 14, 16])}
{/snippet}

{#snippet keysMedia()}
	<div class="flex size-full flex-col items-center justify-center gap-3 bg-muted/40">
		<div class="flex gap-1.5">
			{#each ['⌘', 'K'] as key (key)}
				<kbd
					class="flex size-11 items-center justify-center rounded-xl border border-border bg-background font-sans text-foreground text-lg shadow-sm"
				>
					{key}
				</kbd>
			{/each}
		</div>
		<div class="h-2 w-28 rounded-full bg-foreground/10"></div>
	</div>
{/snippet}

{#snippet releaseMedia()}
	<div class="flex size-full items-center justify-center bg-primary text-primary-foreground">
		<span class="font-medium text-5xl tracking-tighter">2.0</span>
	</div>
{/snippet}

{#snippet likesMeta(count: string)}
	<Heart class="size-4" aria-hidden="true" />
	<span>{count}</span>
{/snippet}

{#snippet metaBeta()}
	{@render likesMeta('1,204')}
{/snippet}
{#snippet metaAndroid()}
	{@render likesMeta('3,918')}
{/snippet}
{#snippet metaOffline()}
	{@render likesMeta('4,827')}
{/snippet}
{#snippet metaSignups()}
	{@render likesMeta('6,175')}
{/snippet}
{#snippet metaSpaces()}
	{@render likesMeta('2,640')}
{/snippet}
{#snippet metaCommand()}
	{@render likesMeta('5,302')}
{/snippet}
{#snippet metaRank()}
	{@render likesMeta('13,916')}
{/snippet}
{#snippet metaTwo()}
	{@render likesMeta('27,130')}
{/snippet}

<svelte:head><title>Timeline — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Timeline</h1>
<p class="mt-2 text-sm text-neutral-500">
	Drag, flick or swipe the track — or focus a card and use the arrow keys.
</p>
<div class="w-full py-6">
	<Timeline
		events={[
			{
				id: 'beta',
				date: '2025-06-12',
				title: 'Private beta opens',
				media: gridMedia,
				meta: metaBeta
			},
			{
				id: 'android',
				date: '2025-08-03',
				title: 'Lumen for Android',
				media: phoneMedia,
				meta: metaAndroid
			},
			{
				id: 'offline',
				date: '2025-10-14',
				title: 'Offline drafts',
				media: syncMedia,
				meta: metaOffline
			},
			{
				id: 'signups',
				date: '2025-11-20',
				title: 'Weekly signups double',
				media: chartMediaSignups,
				meta: metaSignups
			},
			{
				id: 'spaces',
				date: '2026-01-09',
				title: 'Shared spaces',
				media: gridMedia,
				meta: metaSpaces
			},
			{
				id: 'command',
				date: '2026-03-17',
				title: 'The command menu',
				media: keysMedia,
				meta: metaCommand
			},
			{
				id: 'rank',
				date: '2026-05-28',
				title: 'Top 10 in productivity',
				media: chartMediaRank,
				meta: metaRank
			},
			{
				id: 'two',
				date: '2026-08-05',
				title: 'Lumen 2.0',
				media: releaseMedia,
				meta: metaTwo
			}
		]}
		defaultValue="signups"
		aria-label="Lumen release history"
	/>
</div>
