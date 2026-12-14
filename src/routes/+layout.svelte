<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: '/playground/button', label: 'Button' },
		{ href: '/playground/tooltip', label: 'Tooltip' },
		{ href: '/playground/action-swap-roll', label: 'Action swap roll' }
	];
</script>

<div class="mx-auto min-h-screen w-full max-w-3xl px-6 py-10">
	<header class="mb-10 flex flex-wrap items-center gap-x-6 gap-y-2">
		<a href="/" class="text-base font-semibold tracking-tight">beUI Svelte</a>
		<nav class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-500">
			{#each links as link}
				<a href={link.href} class="hover:text-neutral-900">{link.label}</a>
			{/each}
		</nav>
	</header>
	<main>
		{@render children()}
	</main>
</div>
