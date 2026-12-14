<script lang="ts">
	import {
		Braces,
		Calendar,
		Compass,
		FileCode2,
		FileJson2,
		FileText,
		Home,
		Mail,
		Music,
		Palette,
		Settings
	} from 'lucide-svelte';
	import Dock from '$lib/components/motion/dock.svelte';
	import DockItem from '$lib/components/motion/dock-item.svelte';
	import DockSeparator from '$lib/components/motion/dock-separator.svelte';
	import FileTree from '$lib/components/motion/file-tree.svelte';
	import PreviewRail from '$lib/components/motion/preview-rail.svelte';

	let active = $state('home');

	const previewRailItems = [
		{ id: 'dashboard', label: 'Dashboard', description: 'Return to your workspace overview and recent activity.', href: '#dashboard' },
		{ id: 'components', label: 'Components', description: 'Browse motion primitives for React and Next.js.', href: '#components' },
		{ id: 'blocks', label: 'Blocks', description: 'Explore composed, product-ready interface blocks.', href: '#blocks' },
		{ id: 'playground', label: 'Playground', description: 'Tune motion values and preview behavior live.', href: '#playground' },
		{ id: 'docs', label: 'Documentation', description: 'Read installation, usage, and API reference notes.', href: '#docs' },
		{ id: 'changelog', label: 'Changelog', description: 'Review newly launched components and improvements.', href: '#changelog' },
		{ id: 'sponsors', label: 'Sponsors', description: 'Support continued development of the open-source library.', href: '#sponsors' },
		{ id: 'pro', label: 'beUI Pro', description: 'Get premium components and lifetime access.', href: '#pro' },
		{ id: 'examples', label: 'Examples', description: 'See components composed in practical interface patterns.', href: '#examples' },
		{ id: 'templates', label: 'Templates', description: 'Start from polished layouts built with beUI components.', href: '#templates' },
		{ id: 'guides', label: 'Guides', description: 'Learn how to combine motion primitives effectively.', href: '#guides' },
		{ id: 'community', label: 'Community', description: 'Discover what other builders are creating with beUI.', href: '#community' },
		{ id: 'github', label: 'GitHub', description: 'View the source, report issues, and contribute improvements.', href: '#github' },
		{ id: 'about', label: 'About', description: 'Learn more about the ideas and people behind beUI.', href: '#about' }
	];
</script>

{#snippet bracesIcon()}
	<Braces class="size-4 text-sky-500" />
{/snippet}
{#snippet codeIcon()}
	<FileCode2 class="size-4 text-sky-500" />
{/snippet}
{#snippet paletteIcon()}
	<Palette class="size-4 text-pink-500" />
{/snippet}
{#snippet jsonIcon()}
	<FileJson2 class="size-4 text-amber-500" />
{/snippet}
{#snippet textIcon()}
	<FileText class="size-4 text-muted-foreground" />
{/snippet}

{#snippet githubMark()}
	<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-5 w-5">
		<path
			fill-rule="evenodd"
			clip-rule="evenodd"
			d="M12 .5C5.65.5.5 5.65.5 12.02c0 5.1 3.29 9.43 7.86 10.96.58.1.79-.25.79-.56v-2.01c-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.27-1.68-1.27-1.68-1.04-.71.08-.69.08-.69 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.68 1.25 3.34.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18.91-.25 1.89-.38 2.87-.39.97 0 1.96.13 2.87.39 2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.81 1.18 1.84 1.18 3.1 0 4.42-2.7 5.4-5.27 5.68.42.36.78 1.07.78 2.16v3.2c0 .31.21.67.8.56 4.57-1.53 7.85-5.86 7.85-10.96C23.5 5.65 18.35.5 12 .5Z"
		/>
	</svg>
{/snippet}

<svelte:head><title>Dock, file tree &amp; preview rail — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Dock, file tree &amp; preview rail</h1>

<div class="mt-10 flex flex-col gap-16">
	<section id="dock" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Dock — active {active}</h2>
		<div class="flex w-full justify-center">
			<Dock>
				<DockItem aria-label="Home" active={active === 'home'} onclick={() => (active = 'home')}>
					<Home class="h-5 w-5" />
				</DockItem>
				<DockItem aria-label="Mail" active={active === 'mail'} onclick={() => (active = 'mail')}>
					<Mail class="h-5 w-5" />
				</DockItem>
				<DockItem
					aria-label="Calendar"
					active={active === 'calendar'}
					onclick={() => (active = 'calendar')}
				>
					<Calendar class="h-5 w-5" />
				</DockItem>
				<DockItem aria-label="Music" active={active === 'music'} onclick={() => (active = 'music')}>
					<Music class="h-5 w-5" />
				</DockItem>
				<DockItem
					aria-label="Discover"
					active={active === 'discover'}
					onclick={() => (active = 'discover')}
				>
					<Compass class="h-5 w-5" />
				</DockItem>
				<DockSeparator />
				<DockItem
					aria-label="Settings"
					active={active === 'settings'}
					onclick={() => (active = 'settings')}
				>
					<Settings class="h-5 w-5" />
				</DockItem>
				<DockItem aria-label="GitHub">
					{@render githubMark()}
				</DockItem>
			</Dock>
		</div>
		<p class="text-sm text-neutral-500">
			Hover with a mouse and nearby items magnify (gated behind hover-capable pointers; turn it
			off with <code>magnify={'{false}'}</code>).
		</p>
	</section>

	<section id="file-tree" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">File tree</h2>
		<div class="flex min-h-[280px] w-full items-start justify-center px-4 pt-2">
			<div class="w-full max-w-xs p-2">
				<FileTree
					defaultValue="file-tree"
					defaultExpandedIds={['app', 'components']}
					ariaLabel="Project files"
					items={[
						{
							value: 'app',
							name: 'app',
							type: 'folder',
							children: [
								{
									value: 'components',
									name: 'components',
									type: 'folder',
									children: [
										{ value: 'file-tree', name: 'file-tree.tsx', type: 'file', icon: bracesIcon },
										{ value: 'button', name: 'button.tsx', type: 'file', icon: bracesIcon }
									]
								},
								{ value: 'page', name: 'page.tsx', type: 'file', icon: codeIcon },
								{ value: 'styles', name: 'globals.css', type: 'file', icon: paletteIcon }
							]
						},
						{
							value: 'public',
							name: 'public',
							type: 'folder',
							children: [
								{ value: 'logo', name: 'logo.svg', type: 'file' },
								{ value: 'grid', name: 'grid.svg', type: 'file' }
							]
						},
						{ value: 'package', name: 'package.json', type: 'file', icon: jsonIcon },
						{ value: 'readme', name: 'README.md', type: 'file', icon: textIcon }
					]}
				/>
			</div>
		</div>
	</section>

	<section id="preview-rail" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Preview rail — vertical &amp; horizontal</h2>
		<div class="flex w-full flex-col gap-8">
			<PreviewRail
				items={previewRailItems}
				defaultActiveId="docs"
				class="mx-auto h-[360px] w-full max-w-2xl"
			/>
			<PreviewRail
				items={previewRailItems}
				orientation="horizontal"
				defaultActiveId="docs"
				class="mx-auto h-[280px] w-full max-w-2xl"
			/>
		</div>
	</section>
</div>
