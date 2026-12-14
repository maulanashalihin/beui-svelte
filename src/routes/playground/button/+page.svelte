<script lang="ts">
	import { ArrowRight, Download, Trash2 } from 'lucide-svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import ButtonLink from '$lib/components/motion/button/button-link.svelte';

	let presses = $state(0);
</script>

<svelte:head><title>Button — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Button</h1>
<p class="mt-2 text-sm text-neutral-500">
	Press and hold to feel the spring, then try the ripple buttons.
</p>

<div class="mt-10 flex flex-col items-center gap-6">
	<div class="flex flex-wrap items-center justify-center gap-3">
		<Button variant="primary" size="md" onclick={() => presses++}>
			Continue
			<ArrowRight class="h-4 w-4" />
		</Button>
		<Button variant="secondary" size="md">
			<Download class="h-4 w-4" />
			Download
		</Button>
		<Button variant="outline" size="md">Outline</Button>
		<Button variant="ghost" size="md">Ghost</Button>
	</div>
	<div class="flex flex-wrap items-center justify-center gap-3">
		<Button variant="primary" size="sm">Small</Button>
		<Button variant="primary" size="md">Medium</Button>
		<Button variant="primary" size="lg">Large</Button>
		<Button variant="secondary" size="icon" aria-label="Delete">
			<Trash2 class="h-4 w-4" />
		</Button>
	</div>
	<div class="flex flex-wrap items-center justify-center gap-3">
		<Button variant="primary" size="md" ripple>Ripple</Button>
		<Button variant="outline" size="md" ripple>Tap me</Button>
		<ButtonLink href="#button" variant="secondary" size="md">Link</ButtonLink>
	</div>
	<p class="text-xs text-neutral-400">Primary presses: {presses}</p>
</div>
