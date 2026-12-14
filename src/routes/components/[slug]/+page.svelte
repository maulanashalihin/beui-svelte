<script lang="ts">
	import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy } from 'lucide-svelte';
	import { cn } from '$lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const entry = $derived(data.entry);
	const demoUrl = $derived(entry.demo ? `${entry.demo}#${entry.slug}` : null);
	const categoryLabel = $derived(
		{
			components: 'Components',
			blocks: 'Blocks',
			charts: 'Charts',
			casino: 'Casino',
			micro: 'Micro-interactions',
			agents: 'AI agents',
			sounds: 'Sounds'
		}[entry.collection] ?? entry.collection
	);
	const githubUrl = $derived(
		`https://github.com/maulanashalihin/beui-svelte/${entry.srcIsDir ? 'tree' : 'blob'}/main/src/${entry.src}`
	);

	let activeFile = $state(0);
	$effect(() => {
		void entry.slug;
		activeFile = 0;
	});
	const currentFile = $derived(data.files[activeFile] ?? data.files[0]);

	let copied = $state(false);
	async function copySource() {
		if (!currentFile) return;
		try {
			await navigator.clipboard.writeText(currentFile.content);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>{entry.title} — beUI Svelte</title>
</svelte:head>

<nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
	<a href="/directory" class="transition-colors outline-none hover:text-foreground focus-visible:underline">Directory</a>
	<span aria-hidden="true">/</span>
	<a href="/directory?col={entry.collection}" class="transition-colors outline-none hover:text-foreground focus-visible:underline">{categoryLabel}</a>
	<span aria-hidden="true">/</span>
	<span aria-current="page" class="text-foreground">{entry.title}</span>
</nav>

<header class="mt-6">
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-4xl font-semibold tracking-tight text-foreground">{entry.title}</h1>
		<span class="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
			{categoryLabel}
		</span>
	</div>
	<p class="mt-2 font-mono text-sm text-muted-foreground">{entry.slug}</p>
</header>

<!-- Live demo -->
{#if entry.demo}
	<section aria-label="Live demo" class="mt-8">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<h2 class="text-xl font-semibold tracking-tight text-foreground">Live demo</h2>
			<a
				href={demoUrl}
				class="inline-flex items-center gap-1 text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline"
			>
				Open full playground — {entry.demoLabel}
				<ArrowUpRight class="size-3.5" />
			</a>
		</div>
		<div class="mt-4 overflow-hidden rounded-3xl border border-border bg-card">
			<iframe
				title="{entry.title} live demo"
				src={demoUrl}
				loading="lazy"
				class="h-[560px] w-full"
			></iframe>
		</div>
		<p class="mt-3 text-sm text-muted-foreground">
			Interactive — the preview above is the real component. It opens on the
			{entry.demoLabel} playground page, scrolled to this component.
		</p>
	</section>
{/if}

<div class="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
	<!-- Source -->
	<section aria-label="Source code" class="min-w-0">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<h2 class="text-xl font-semibold tracking-tight text-foreground">Source</h2>
			<a
				href={githubUrl}
				target="_blank"
				rel="noreferrer"
				class="inline-flex items-center gap-1 text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline"
			>
				View on GitHub
				<ArrowUpRight class="size-3.5" />
			</a>
		</div>

		{#if data.files.length > 1}
			<div class="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Files">
				{#each data.files as file, i (file.path)}
					<button
						type="button"
						role="tab"
						aria-selected={activeFile === i}
						onclick={() => (activeFile = i)}
						class={cn(
							'rounded-full px-3 py-1.5 font-mono text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
							activeFile === i
								? 'bg-primary text-primary-foreground'
								: 'bg-muted text-muted-foreground hover:text-foreground'
						)}
					>
						{file.path.split('/').pop()}
					</button>
				{/each}
			</div>
		{/if}

		<div class="mt-4 overflow-hidden rounded-3xl bg-neutral-950 text-neutral-100">
			<div class="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span class="truncate font-mono text-xs text-neutral-400">{currentFile?.path}</span>
				<button
					type="button"
					onclick={copySource}
					class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40"
				>
					{#if copied}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
				</button>
			</div>
			<pre class="max-h-[640px] overflow-auto px-5 py-5 font-mono text-[12.5px] leading-relaxed">{currentFile?.content}</pre>
		</div>
	</section>

	<!-- Install rail -->
	<aside class="flex flex-col gap-8">
		<section aria-label="Install">
			<h2 class="text-lg font-semibold tracking-tight text-foreground">Install</h2>
			<ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
				<li>Paste <code class="font-mono text-foreground">src/lib/theme.css</code> into your globals CSS once.</li>
				<li>Copy the file{#if data.files.length > 1}s{/if} below, keeping the folder layout — imports are relative.</li>
				<li>Copy every shared file listed below that you do not have yet.</li>
				{#if data.libraries.length > 0}
					<li>Install: <code class="font-mono text-foreground">{data.libraries.join(' ')}</code></li>
				{/if}
			</ol>
			<div class="mt-4 rounded-2xl border border-border bg-card p-4">
				<p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">Files to copy</p>
				<ul class="mt-2 space-y-1 font-mono text-xs break-all text-foreground">
					{#each data.files as file (file.path)}
						<li>src/{file.path}</li>
					{/each}
				</ul>
				{#if data.shared.length > 0}
					<p class="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">Shared files</p>
					<ul class="mt-2 space-y-1 font-mono text-xs break-all text-muted-foreground">
						{#each data.shared as f (f)}
							<li>src/{f}</li>
						{/each}
					</ul>
				{/if}
			</div>
		</section>

		{#if data.related.length > 0}
			<section aria-label="Related components">
				<h2 class="text-lg font-semibold tracking-tight text-foreground">Related</h2>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each data.related as rel (rel.slug)}
						<a
							href="/components/{rel.slug}"
							class="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{rel.title}
						</a>
					{/each}
				</div>
			</section>
		{/if}
	</aside>
</div>

<!-- Prev / next -->
<nav aria-label="More components" class="mt-14 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
	{#if data.prev}
		<a
			href="/components/{data.prev.slug}"
			class="group rounded-3xl border border-border bg-card p-5 outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				<ArrowLeft class="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Previous
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.prev.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.prev.slug}</span>
		</a>
	{:else}
		<span></span>
	{/if}
	{#if data.next}
		<a
			href="/components/{data.next.slug}"
			class="group rounded-3xl border border-border bg-card p-5 text-right outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				Next <ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5" />
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.next.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.next.slug}</span>
		</a>
	{/if}
</nav>
