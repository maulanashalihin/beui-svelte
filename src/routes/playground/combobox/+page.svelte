<script lang="ts">
	import {
		ArrowUpRight,
		Blocks,
		Box,
		Circle,
		Component as ComponentIcon,
		Folder,
		Home,
		Layers3
	} from 'lucide-svelte';
	import Breadcrumb from '$lib/components/motion/breadcrumb.svelte';
	import BreadcrumbItem from '$lib/components/motion/breadcrumb-item.svelte';
	import BreadcrumbLink from '$lib/components/motion/breadcrumb-link.svelte';
	import BreadcrumbList from '$lib/components/motion/breadcrumb-list.svelte';
	import BreadcrumbPage from '$lib/components/motion/breadcrumb-page.svelte';
	import BreadcrumbSeparator from '$lib/components/motion/breadcrumb-separator.svelte';
	import Combobox from '$lib/components/motion/combobox/context.svelte';
	import ComboboxContent from '$lib/components/motion/combobox/content.svelte';
	import ComboboxEmpty from '$lib/components/motion/combobox/empty.svelte';
	import ComboboxGroup from '$lib/components/motion/combobox/group.svelte';
	import ComboboxInput from '$lib/components/motion/combobox/input.svelte';
	import ComboboxItem from '$lib/components/motion/combobox/item.svelte';
	import ComboboxLabel from '$lib/components/motion/combobox/label.svelte';
	import ComboboxList from '$lib/components/motion/combobox/list.svelte';
	import ComboboxSeparator from '$lib/components/motion/combobox/separator.svelte';
	import ComboboxTrigger from '$lib/components/motion/combobox/trigger.svelte';
	import MultiSelect from '$lib/components/motion/multi-select/context.svelte';
	import MultiSelectContent from '$lib/components/motion/multi-select/content.svelte';
	import MultiSelectEmpty from '$lib/components/motion/multi-select/empty.svelte';
	import MultiSelectGroup from '$lib/components/motion/multi-select/group.svelte';
	import MultiSelectInput from '$lib/components/motion/multi-select/input.svelte';
	import MultiSelectItem from '$lib/components/motion/multi-select/item.svelte';
	import MultiSelectLabel from '$lib/components/motion/multi-select/label.svelte';
	import MultiSelectList from '$lib/components/motion/multi-select/list.svelte';
	import MultiSelectTrigger from '$lib/components/motion/multi-select/trigger.svelte';
	import MultiSelectValue from '$lib/components/motion/multi-select/value.svelte';
	import MorphSelect from '$lib/components/motion/select-morph.svelte';
	import MorphSelectContent from '$lib/components/motion/select-morph-content.svelte';
	import MorphSelectItem from '$lib/components/motion/select-morph-item.svelte';
	import MorphSelectTrigger from '$lib/components/motion/select-morph-trigger.svelte';
	import MorphSelectValue from '$lib/components/motion/select-morph-value.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const WORKSPACES = [
		{
			value: 'studio',
			label: 'Design studio',
			detail: '12 projects',
			group: 'Recent',
			icon: ComponentIcon,
			color: 'bg-amber-400/20 text-amber-700 dark:text-amber-300'
		},
		{
			value: 'product',
			label: 'Product team',
			detail: '8 projects',
			group: 'Recent',
			icon: Layers3,
			color: 'bg-sky-400/20 text-sky-700 dark:text-sky-300'
		},
		{
			value: 'playground',
			label: 'Playground',
			detail: '24 experiments',
			group: 'Workspaces',
			icon: Blocks,
			color: 'bg-emerald-400/20 text-emerald-700 dark:text-emerald-300'
		},
		{
			value: 'archive',
			label: 'Component archive',
			detail: '41 components',
			group: 'Workspaces',
			icon: Box,
			color: 'bg-rose-400/20 text-rose-700 dark:text-rose-300'
		}
	] as const;

	const teamColors: Record<string, string> = {
		design: 'fill-rose-500 text-rose-500',
		engineering: 'fill-sky-500 text-sky-500',
		product: 'fill-amber-500 text-amber-500',
		research: 'fill-cyan-500 text-cyan-500',
		marketing: 'fill-emerald-500 text-emerald-500',
		operations: 'fill-slate-500 text-slate-500'
	};

	const TEAMS = [
		{ value: 'design', label: 'Design', group: 'Product teams' },
		{ value: 'engineering', label: 'Engineering', group: 'Product teams' },
		{ value: 'product', label: 'Product', group: 'Product teams' },
		{ value: 'research', label: 'Research', group: 'Product teams' },
		{ value: 'marketing', label: 'Marketing', group: 'Business teams' },
		{ value: 'operations', label: 'Operations', group: 'Business teams' }
	] as const;

	const PATH = [
		'Workspace',
		'Projects',
		'Website',
		'Design system',
		'Components',
		'Navigation',
		'Breadcrumb'
	];

	let workspace = $state('studio');
	let teams = $state<string[]>(['design', 'engineering']);
	let framework = $state('next');
	let depth = $state(5);
	let pageEl = $state<HTMLSpanElement | undefined>(undefined);
	let restorePageFocus = $state(false);

	const crumbItems = $derived(
		PATH.slice(0, depth + 1).map((label) => ({ id: label, label }))
	);

	$effect(() => {
		void depth;
		if (restorePageFocus && pageEl) {
			pageEl.focus();
			restorePageFocus = false;
		}
	});
</script>

{#snippet workspaceMark(value: string)}
	{@const workspaceEntry = WORKSPACES.find((item) => item.value === value)}
	{#if workspaceEntry}
		{@const Icon = workspaceEntry.icon}
		<span class={`grid size-7 shrink-0 place-items-center rounded-full ${workspaceEntry.color}`}>
			<Icon class="size-3.5" />
		</span>
	{/if}
{/snippet}

<svelte:head><title>Combobox — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Combobox, multi-select, morph select &amp; breadcrumb</h1>

<SoundProvider>
	<div class="mt-10 flex max-w-lg flex-col gap-16">
		<section id="combobox" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Combobox</h2>
			<div class="w-full max-w-72">
				<p class="mb-2 text-xs font-medium text-muted-foreground">Workspace</p>
				<Combobox sound bind:value={workspace}>
					<ComboboxTrigger class="h-12 px-2.5">
						<ComboboxInput aria-label="Search workspaces" placeholder="Search workspaces…" />
					</ComboboxTrigger>
					<ComboboxContent class="w-72">
						<ComboboxList ariaLabel="Workspaces" class="p-2">
							<ComboboxEmpty>No workspaces found.</ComboboxEmpty>
							{#each ['Recent', 'Workspaces'] as group, groupIndex (group)}
								<ComboboxGroup>
									{#if groupIndex > 0}
										<ComboboxSeparator />
									{/if}
									<ComboboxLabel>{group}</ComboboxLabel>
									{#each WORKSPACES.filter((item) => item.group === group) as item (item.value)}
										<ComboboxItem
											value={item.value}
											textValue={item.label}
											keywords={[item.detail, item.group]}
											class="py-2"
										>
											<span class="flex min-w-0 items-center gap-2.5">
												{@render workspaceMark(item.value)}
												<span class="min-w-0">
													<span class="block truncate font-medium text-foreground">
														{item.label}
													</span>
													<span class="block truncate text-xs text-muted-foreground">
														{item.detail}
													</span>
												</span>
											</span>
										</ComboboxItem>
									{/each}
								</ComboboxGroup>
							{/each}
						</ComboboxList>
					</ComboboxContent>
				</Combobox>
			</div>
			<p class="text-xs text-neutral-400">Value: {workspace}</p>
		</section>

		<section id="multi-select" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Multi-select</h2>
			<div class="w-full max-w-sm">
				<MultiSelect bind:value={teams}>
					<MultiSelectTrigger>
						<MultiSelectValue placeholder="Choose teams" />
						<MultiSelectInput aria-label="Search teams" />
					</MultiSelectTrigger>
					<MultiSelectContent>
						<MultiSelectList ariaLabel="Teams">
							<MultiSelectEmpty>No teams found.</MultiSelectEmpty>
							{#each ['Product teams', 'Business teams'] as group (group)}
								<MultiSelectGroup>
									<MultiSelectLabel>{group}</MultiSelectLabel>
									{#each TEAMS.filter((item) => item.group === group) as team (team.value)}
										<MultiSelectItem value={team.value} textValue={team.label}>
											<span class="flex items-center gap-2.5">
												<Circle aria-hidden="true" class={`size-2.5 ${teamColors[team.value]}`} />
												{team.label}
											</span>
										</MultiSelectItem>
									{/each}
								</MultiSelectGroup>
							{/each}
						</MultiSelectList>
					</MultiSelectContent>
				</MultiSelect>
			</div>
			<p class="text-xs text-neutral-400">Values: {teams.join(', ')}</p>
		</section>

		<section id="select-morph" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Morph select</h2>
			<div class="w-56">
				<MorphSelect sound bind:value={framework}>
					<MorphSelectTrigger>
						<MorphSelectValue placeholder="Pick a framework" />
					</MorphSelectTrigger>
					<MorphSelectContent>
						<MorphSelectItem value="next" labelText="Next.js">Next.js</MorphSelectItem>
						<MorphSelectItem value="remix" labelText="Remix">Remix</MorphSelectItem>
						<MorphSelectItem value="astro" labelText="Astro">Astro</MorphSelectItem>
						<MorphSelectItem value="vite" labelText="Vite">Vite</MorphSelectItem>
					</MorphSelectContent>
				</MorphSelect>
			</div>
			<p class="text-xs text-neutral-400">Value: {framework}</p>
		</section>

		<section id="breadcrumb" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Breadcrumb — data-driven collapsing path</h2>
			<div class="w-full max-w-lg">
				<Breadcrumb class="min-h-[4.25rem] sm:min-h-8">
					<BreadcrumbList maxItems={3} items={crumbItems} />
				</Breadcrumb>
				<div class="min-h-20 border-t border-border/60 pt-5">
					{#if depth < PATH.length - 1}
						<button
							type="button"
							onclick={() => {
								depth = Math.min(depth + 1, PATH.length - 1);
							}}
							class="flex w-full items-center gap-3 rounded-full border border-border/60 px-4 py-3 text-start text-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<Folder aria-hidden="true" class="size-4 text-muted-foreground" />
							<span class="flex-1">{PATH[depth + 1]}</span>
							<ArrowUpRight aria-hidden="true" class="size-3.5 text-muted-foreground" />
						</button>
					{:else}
						<p class="py-3 text-center text-sm text-muted-foreground">
							Choose a parent path to go back.
						</p>
					{/if}
				</div>
			</div>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Breadcrumb — composed children</h2>
			<Breadcrumb>
				<BreadcrumbList>
					{#each PATH.slice(0, depth + 1) as label, index (label)}
						<BreadcrumbItem>
							{#if index > 0}
								<BreadcrumbSeparator />
							{/if}
							{#if index === depth}
								<BreadcrumbPage bind:element={pageEl} tabindex={-1}>
									{#if index === 0}
										<Home aria-hidden="true" />
									{/if}
									{label}
								</BreadcrumbPage>
							{:else}
								<BreadcrumbLink
									href={`#${label.toLowerCase()}`}
									onclick={(event) => {
										if (
											event.metaKey ||
											event.ctrlKey ||
											event.shiftKey ||
											event.altKey ||
											event.button !== 0
										)
											return;
										event.preventDefault();
										restorePageFocus = true;
										depth = index;
									}}
								>
									{#if index === 0}
										<Home aria-hidden="true" />
									{/if}
									{label}
								</BreadcrumbLink>
							{/if}
						</BreadcrumbItem>
					{/each}
				</BreadcrumbList>
			</Breadcrumb>
			<p class="text-xs text-neutral-400">
				Children mode renders every segment (Svelte snippets are opaque, so collapsing needs
				the `items` prop above).
			</p>
		</section>
	</div>
</SoundProvider>
