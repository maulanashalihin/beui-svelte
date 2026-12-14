<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const isHome = $derived(
		page.url.pathname === '/' ||
			page.url.pathname.startsWith('/directory') ||
			page.url.pathname.startsWith('/components/')
	);
</script>

<div class="mx-auto min-h-screen w-full px-6 {isHome ? 'max-w-6xl' : 'max-w-3xl'} py-10">
	<header class="mb-10 flex flex-wrap items-center gap-x-6 gap-y-2">
		<a href="/" class="text-base font-semibold tracking-tight text-foreground">beUI Svelte</a>
		<nav class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
			<a href="/directory" class="transition-colors hover:text-foreground">Components</a>
			<a href="/#install" class="transition-colors hover:text-foreground">Install</a>
			<a href="/#agents" class="transition-colors hover:text-foreground">For agents</a>
			<a
				href="https://github.com/maulanashalihin/beui-svelte"
				target="_blank"
				rel="noreferrer"
				class="transition-colors hover:text-foreground"
			>
				GitHub
			</a>
		</nav>
	</header>
	<main>
		{@render children()}
	</main>
</div>
