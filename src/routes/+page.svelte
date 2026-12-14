<script lang="ts">
	const demos = [
		{
			href: '/playground/button',
			title: 'Button',
			text: 'Base button: variants, sizes, press spring, optional ripple.'
		},
		{
			href: '/playground/tooltip',
			title: 'Tooltip',
			text: 'Custom port: grace corridor, warm toolbar timing, keyboard focus, arrow.'
		},
		{
			href: '/playground/action-swap-roll',
			title: 'Action swap roll',
			text: 'Label and icon roll between states on press; width glides on a spring.'
		}
	];
</script>

<h1 class="text-3xl font-semibold tracking-tight">Playground</h1>
<p class="mt-3 max-w-xl text-sm leading-6 text-neutral-600">
	SvelteKit app for developing beUI Svelte components. Only components under
	<code class="rounded bg-neutral-100 px-1 py-0.5 text-xs">src/lib/components</code>
	(plus their shared <code class="rounded bg-neutral-100 px-1 py-0.5 text-xs">src/lib</code> files) are
	shipped to user projects; these routes are demo-only.
</p>
<ul class="mt-8 grid gap-3">
	{#each demos as demo}
		<li>
			<a
				href={demo.href}
				class="block rounded-2xl border border-neutral-200 p-5 transition-colors hover:border-neutral-400"
			>
				<span class="block text-base font-medium">{demo.title}</span>
				<span class="mt-1 block text-sm text-neutral-500">{demo.text}</span>
			</a>
		</li>
	{/each}
</ul>
