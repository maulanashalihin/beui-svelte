<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import ThemeToggle from '$lib/components/motion/theme-toggle.svelte';

	let { children }: { children: Snippet } = $props();

	const isHome = $derived(
		page.url.pathname === '/' ||
			page.url.pathname.startsWith('/directory') ||
			page.url.pathname.startsWith('/components/')
	);
	// Component pages carry a sidebar, so they get a wider docs-style shell.
	const isComponentPage = $derived(page.url.pathname.startsWith('/components/'));

	// Initial value mirrors the no-FOUC boot script in app.html, which already
	// applied the stored/OS theme to <html> before first paint.
	let dark = $state(
		typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
	);

	// Persist + mirror the boot script's attributes on every toggle. The
	// ThemeToggle hook itself toggles the `.dark` class (inside the view
	// transition); this keeps localStorage, data-theme and the html backdrop
	// color in sync, exactly like dulak-beui's applyTheme.
	$effect(() => {
		try {
			const theme = dark ? 'dark' : 'light';
			localStorage.setItem('theme', theme);
			document.documentElement.setAttribute('data-theme', theme);
			document.documentElement.style.backgroundColor = dark ? '#151515' : '#fdfdfd';
			document.documentElement.style.colorScheme = theme;
		} catch {
			// private mode / SSR — the boot script has already applied a theme
		}
	});
</script>

<div class="mx-auto min-h-screen w-full px-6 {isComponentPage ? 'max-w-[1480px]' : isHome ? 'max-w-6xl' : 'max-w-3xl'} py-10">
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
		<div class="ml-auto">
			<ThemeToggle
				variant="circle"
				start="top-right"
				bind:dark
				class="rounded-full border border-border bg-card p-2 text-foreground transition-colors hover:bg-muted"
				iconClass="size-4"
			/>
		</div>
	</header>
	<main>
		{@render children()}
	</main>
</div>
