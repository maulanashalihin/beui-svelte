<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import ThemeToggle from '$lib/components/motion/theme-toggle.svelte';
	import { Menu, X } from 'lucide-svelte';

	let { children }: { children: Snippet } = $props();
	let menuOpen = $state(false);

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

<div class="mx-auto min-h-screen w-full px-4 {isComponentPage ? 'max-w-[1480px]' : isHome ? 'max-w-6xl' : 'max-w-3xl'} pb-6 sm:px-6 sm:pb-10">
	<header class="sticky top-0 z-40 -mx-4 flex flex-wrap items-center gap-x-3 border-b border-border/70 bg-background/80 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:gap-x-6 sm:px-6">
		<a href="/" class="text-base font-semibold tracking-tight text-foreground">beUI Svelte</a>
		<nav class="hidden items-center gap-6 text-sm text-muted-foreground sm:flex" aria-label="Primary">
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
		<div class="ml-auto flex items-center gap-1 sm:gap-2">
			<ThemeToggle
				variant="circle"
				start="top-right"
				bind:dark
				class="size-11 shrink-0 rounded-full border border-border bg-card p-2 text-foreground transition-colors hover:bg-muted"
				iconClass="size-5"
			/>
			<button
				type="button"
				class="inline-flex size-11 items-center justify-center rounded-full text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
				aria-expanded={menuOpen}
				aria-controls="mobile-nav"
				aria-label={menuOpen ? 'Close menu' : 'Open menu'}
				onclick={() => (menuOpen = !menuOpen)}
			>
				{#if menuOpen}<X class="size-5" />{:else}<Menu class="size-5" />{/if}
			</button>
		</div>
		{#if menuOpen}
			<nav id="mobile-nav" aria-label="Mobile" class="-mx-4 mt-2 -mb-2.5 basis-full border-t border-border/70 px-4 pb-2 sm:hidden">
				<a href="/directory" onclick={() => (menuOpen = false)} class="flex min-h-12 items-center text-base font-medium text-foreground">Components</a>
				<a href="/#install" onclick={() => (menuOpen = false)} class="flex min-h-12 items-center text-base font-medium text-foreground">Install</a>
				<a href="/#agents" onclick={() => (menuOpen = false)} class="flex min-h-12 items-center text-base font-medium text-foreground">For agents</a>
				<a
					href="https://github.com/maulanashalihin/beui-svelte"
					target="_blank"
					rel="noreferrer"
					onclick={() => (menuOpen = false)}
					class="flex min-h-12 items-center text-base font-medium text-foreground"
				>
					GitHub
				</a>
			</nav>
		{/if}
	</header>
	<main class="pt-6 sm:pt-8">
		{@render children()}
	</main>
</div>
