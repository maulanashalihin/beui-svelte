<script lang="ts">
	import { page } from '$app/state';
	import { ArrowUpRight, Search, X } from 'lucide-svelte';
	import entries from '$lib/component-directory.json';
	import { cn } from '$lib/utils';

	type Entry = {
		slug: string;
		collection: string;
		title: string;
		category: string;
		src: string;
		srcIsDir: boolean;
		demo: string | null;
		demoLabel: string | null;
	};

	const all = entries as Entry[];
	const COLLECTIONS: Array<{ id: string; label: string }> = [
		{ id: 'components', label: 'Components' },
		{ id: 'blocks', label: 'Blocks' },
		{ id: 'charts', label: 'Charts' },
		{ id: 'micro', label: 'Micro-interactions' },
		{ id: 'agents', label: 'AI agents' },
		{ id: 'sounds', label: 'Sounds' }
	];
	const COLLECTION_LABELS: Record<string, string> = Object.fromEntries(
		COLLECTIONS.map((c) => [c.id, c.label])
	);
	const countFor = (id: string) => all.filter((e) => e.collection === id).length;

	let query = $state('');
	let collection = $state<string>('all');

	// Apply ?q= / ?col= on the client after mount (search params are not
	// available while prerendering the static copy of this page).
	$effect(() => {
		const q = page.url.searchParams.get('q');
		if (q) query = q;
		const col = page.url.searchParams.get('col');
		if (col) collection = col;
	});
	let searchEl = $state<HTMLInputElement | null>(null);

	const results = $derived.by(() => {
		const q = query.trim().toLowerCase().replace(/[-_]+/g, ' ');
		return all.filter((e) => {
			if (collection !== 'all' && e.collection !== collection) return false;
			if (!q) return true;
			const haystack = `${e.slug} ${e.title} ${e.collection} ${e.demoLabel ?? ''}`
				.toLowerCase()
				.replace(/[-_]+/g, ' ');
			return q.split(/\s+/).every((word) => haystack.includes(word));
		});
	});

	function sourceUrl(e: Entry) {
		const kind = e.srcIsDir ? 'tree' : 'blob';
		return `https://github.com/maulanashalihin/beui-svelte/${kind}/main/src/${e.src}`;
	}

	function onGlobalKey(event: KeyboardEvent) {
		if (event.key === '/' && document.activeElement !== searchEl) {
			const target = event.target as HTMLElement | null;
			if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
			event.preventDefault();
			searchEl?.focus();
		}
	}
</script>

<svelte:window onkeydown={onGlobalKey} />
<svelte:head>
	<title>Component directory — beUI Svelte</title>
	<meta
		name="description"
		content="Browse every beUI Svelte component — search by name, filter by collection, open a page to try it live and copy its source."
	/>
</svelte:head>

<section>
	<h1 class="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
		Component directory
	</h1>
	<p class="mt-3 max-w-xl text-muted-foreground">
		Every component in the library. Search by name — for example "input" or "dropdown" — then open
		its page to try it live and copy its source.
	</p>

	<div class="relative mt-8">
		<Search
			class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<input
			bind:this={searchEl}
			bind:value={query}
			type="search"
			placeholder="Search components…  ( / )"
			aria-label="Search components"
			onkeydown={(event) => {
				if (event.key === 'Escape') query = '';
			}}
			class="h-12 w-full rounded-full border border-border bg-card pr-11 pl-11 text-base text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
		/>
		{#if query}
			<button
				type="button"
				aria-label="Clear search"
				onclick={() => {
					query = '';
					searchEl?.focus();
				}}
				class="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			>
				<X class="size-4" />
			</button>
		{/if}
	</div>

	<div class="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by collection">
		<button
			type="button"
			aria-pressed={collection === 'all'}
			onclick={() => (collection = 'all')}
			class={cn(
				'inline-flex min-h-10 items-center rounded-full px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
				collection === 'all'
					? 'bg-primary text-primary-foreground'
					: 'bg-muted text-muted-foreground hover:text-foreground'
			)}
		>
			All · {all.length}
		</button>
		{#each COLLECTIONS as col (col.id)}
			<button
				type="button"
				aria-pressed={collection === col.id}
				onclick={() => (collection = col.id)}
				class={cn(
					'inline-flex min-h-10 items-center rounded-full px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
					collection === col.id
						? 'bg-primary text-primary-foreground'
						: 'bg-muted text-muted-foreground hover:text-foreground'
				)}
			>
				{col.label} · {countFor(col.id)}
			</button>
		{/each}
	</div>

	<p class="mt-6 text-sm text-muted-foreground" aria-live="polite">
		{results.length} {results.length === 1 ? 'component' : 'components'}
		{#if query || collection !== 'all'}
			found
		{/if}
	</p>

	{#if results.length === 0}
		<div class="mt-4 rounded-3xl border border-border bg-card p-10 text-center">
			<p class="font-medium text-foreground">No component matches “{query}”</p>
			<p class="mt-2 text-sm text-muted-foreground">
				Try a shorter name, or browse a collection above.
			</p>
			<button
				type="button"
				onclick={() => {
					query = '';
					collection = 'all';
				}}
				class="mt-5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				Clear search
			</button>
		</div>
	{:else}
		<div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each results as entry (entry.slug)}
				<article
					class="group relative flex flex-col rounded-3xl border border-border bg-card p-5 transition-colors hover:border-border-strong focus-within:ring-2 focus-within:ring-ring"
				>
					<div class="flex items-start justify-between gap-3">
						<h2 class="min-w-0">
							<a
								href="/components/{entry.slug}"
								class="font-medium text-foreground outline-none after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus-visible:underline"
							>
								{entry.title}
							</a>
						</h2>
						<span class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
							{COLLECTION_LABELS[entry.collection] ?? entry.collection}
						</span>
					</div>
					<p class="mt-1 truncate font-mono text-xs text-muted-foreground">{entry.slug}</p>
					<div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm">
						<a
							href={sourceUrl(entry)}
							target="_blank"
							rel="noreferrer"
							class="relative z-10 inline-flex min-h-9 items-center gap-1 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:underline sm:min-h-0"
						>
							Source
							<ArrowUpRight class="size-3.5" />
						</a>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</section>
