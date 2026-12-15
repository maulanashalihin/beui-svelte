<script lang="ts">
	import { page } from '$app/state';
	import { ArrowRight, Search } from 'lucide-svelte';

	const status = $derived(page.status);
	const message = $derived(page.error?.message ?? 'Not Found');
</script>

<svelte:head>
	<title>{status} — beUI Svelte</title>
</svelte:head>

<div class="py-10 sm:py-16">
	<p class="text-sm font-medium text-muted-foreground">{status}</p>
	<h1 class="mt-2 text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl">
		Page not found
	</h1>
	<p class="mt-3 max-w-xl text-muted-foreground">{message}</p>
	<p class="mt-2 max-w-xl text-muted-foreground">
		The page may have moved, or the name may be mistyped. Search the directory to find the
		component you're looking for.
	</p>
	<div class="mt-8 flex flex-wrap gap-3">
		<a
			href="/directory"
			class="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
		>
			Browse components
			<ArrowRight class="size-4" />
		</a>
		<a
			href="/"
			class="inline-flex h-12 items-center gap-2 rounded-full border border-border px-6 text-base font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
		>
			<Search class="size-4" />
			Go to home
		</a>
	</div>
</div>
