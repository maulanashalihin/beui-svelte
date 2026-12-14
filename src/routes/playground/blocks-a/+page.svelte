<script lang="ts">
	import {
		Archive,
		BadgeCheck,
		Bell,
		Blocks,
		BookOpen,
		Bot,
		Brush,
		CalendarClock,
		ChartSpline,
		ChevronRight,
		ClipboardCheck,
		CloudUpload,
		Copy,
		Download,
		Eye,
		FileText,
		FolderOpen,
		Gauge,
		GitBranch,
		Home,
		Inbox,
		Images,
		Megaphone,
		MessageCircle,
		Music,
		PackageOpen,
		Palette,
		Phone,
		PhoneOff,
		Pin,
		Plus,
		RefreshCw,
		Rocket,
		Send,
		Settings,
		Siren,
		SwatchBook,
		Timer,
		UploadCloud,
		User,
		Users,
		Webhook,
		Workflow
	} from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import CommandPalette from '$lib/components/motion/command-palette.svelte';
	import DynamicIsland from '$lib/components/motion/dynamic-island.svelte';
	import DynamicIslandView from '$lib/components/motion/dynamic-island-view.svelte';
	import ExpandableActionBar from '$lib/components/motion/expandable-action-bar.svelte';
	import ExpandableTabs from '$lib/components/motion/expandable-tabs.svelte';
	import MorphingSearch from '$lib/components/motion/morphing-search.svelte';
	import MorphingTabs from '$lib/components/motion/morphing-tabs.svelte';
	import NumberTicker from '$lib/components/motion/number-ticker.svelte';
	import OverflowActions from '$lib/components/motion/overflow-actions.svelte';

	// Dynamic island
	type IslandView = 'call' | 'timer' | 'music' | null;
	let islandView = $state<IslandView>(null);
	let seconds = $state(154);

	$effect(() => {
		if (islandView !== 'timer') return;
		const id = window.setInterval(() => {
			seconds = seconds > 0 ? seconds - 1 : 0;
		}, 1000);
		return () => window.clearInterval(id);
	});

	const formatClock = (totalSeconds: number) => {
		const m = Math.floor(totalSeconds / 60);
		const s = totalSeconds % 60;
		return `${m}:${String(s).padStart(2, '0')}`;
	};

	const BAR_DELAYS = [0, 180, 90, 270];

	// Command palette
	let paletteOpen = $state(false);
	const paletteItems = [
		{ id: 'home', label: 'Go to Home', group: 'Navigation', icon: Home, hint: 'G H', onSelect: () => {} },
		{ id: 'profile', label: 'Open profile', group: 'Navigation', icon: User, hint: 'G P', onSelect: () => {} },
		{ id: 'settings', label: 'Settings', group: 'Navigation', icon: Settings, onSelect: () => {} },
		{ id: 'new-doc', label: 'Create document', group: 'Actions', icon: FileText, hint: '⌘ N', onSelect: () => {} },
		{ id: 'new-project', label: 'New project', group: 'Actions', icon: Plus, hint: '⌘ ⇧ N', onSelect: () => {} }
	];

	// Morphing search
	const searchItems = [
		{ id: 'project-folder', title: 'Project Folder', description: 'Block · Files and previews', keywords: ['files', 'overlay'], icon: FolderOpen },
		{ id: 'motion-components', title: 'Motion components', description: 'Collection · Interaction primitives', keywords: ['animation', 'components'], icon: Blocks },
		{ id: 'agent-interfaces', title: 'Agent interfaces', description: 'Collection · AI building blocks', keywords: ['ai', 'chat'], icon: Bot },
		{ id: 'installation', title: 'Installation guide', description: 'Documentation · Add your first component', keywords: ['setup', 'shadcn'], icon: BookOpen },
		{ id: 'design-tokens', title: 'Design tokens', description: 'Documentation · Color, type, and motion', keywords: ['theme', 'styles'], icon: Palette }
	];

	// Expandable action bar
	let barExpanded = $state(false);
	let barActiveId = $state('send');

	// Overflow actions
	let overflowExpanded = $state(false);

	// Morphing tabs
	const ROOM_CONTENT: Record<string, { eyebrow: string; title: string; detail: string; accent: string }> = {
		'room-2': {
			eyebrow: 'quiet focus',
			title: 'Room 2',
			detail: 'A small space for the work that needs a little more air around it.',
			accent: '#db5b2f'
		},
		general: {
			eyebrow: 'shared space',
			title: 'General',
			detail: 'The common room for notes, links and the ideas that are still finding their shape.',
			accent: '#1bb273'
		},
		archive: {
			eyebrow: 'kept close',
			title: 'Archive',
			detail: 'Past rooms stay available without competing with the conversations in motion.',
			accent: '#7a6de2'
		}
	};
	let roomOrder = $state<string[]>(Object.keys(ROOM_CONTENT));
	let roomValue = $state<string | null>('room-2');
</script>

{#snippet sendIcon()}<Send class="h-4 w-4" />{/snippet}
{#snippet copyIcon()}<Copy class="h-4 w-4" />{/snippet}
{#snippet downloadIcon()}<Download class="h-4 w-4" />{/snippet}
{#snippet archiveIcon()}<Archive class="h-4 w-4" />{/snippet}
{#snippet bellIcon()}<Bell class="h-4 w-4" />{/snippet}
{#snippet settingsIcon()}<Settings class="h-4 w-4" />{/snippet}
{#snippet eyeIcon()}<Eye class="h-4 w-4" />{/snippet}
{#snippet pinIcon()}<Pin class="h-4 w-4" />{/snippet}
{#snippet branchIcon()}<GitBranch class="h-4 w-4" />{/snippet}
{#snippet scheduleIcon()}<CalendarClock class="h-4 w-4" />{/snippet}

{#snippet rocketIcon()}<Rocket class="h-4 w-4" />{/snippet}
{#snippet inboxIcon()}<Inbox class="h-4 w-4" />{/snippet}
{#snippet workflowIcon()}<Workflow class="h-4 w-4" />{/snippet}
{#snippet packageIcon()}<PackageOpen class="h-4 w-4" />{/snippet}
{#snippet chartIcon()}<ChartSpline class="h-4 w-4" />{/snippet}

{#snippet menuRow(icon: Snippet, label: string)}
	<button
		type="button"
		class="flex h-8 w-full items-center gap-3 rounded-full px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted"
	>
		<span class="text-muted-foreground">{@render icon()}</span>
		<span class="flex-1">{label}</span>
		<ChevronRight class="h-4 w-4 text-muted-foreground" />
	</button>
{/snippet}

{#snippet fileTextIcon()}<FileText class="h-4 w-4" />{/snippet}
{#snippet clipboardIcon()}<ClipboardCheck class="h-4 w-4" />{/snippet}
{#snippet megaphoneIcon()}<Megaphone class="h-4 w-4" />{/snippet}
{#snippet calendarIcon()}<CalendarClock class="h-4 w-4" />{/snippet}
{#snippet cloudUploadIcon()}<CloudUpload class="h-4 w-4" />{/snippet}
{#snippet messageIcon()}<MessageCircle class="h-4 w-4" />{/snippet}
{#snippet usersIcon()}<Users class="h-4 w-4" />{/snippet}
{#snippet badgeCheckIcon()}<BadgeCheck class="h-4 w-4" />{/snippet}
{#snippet gitBranchIcon()}<GitBranch class="h-4 w-4" />{/snippet}
{#snippet webhookIcon()}<Webhook class="h-4 w-4" />{/snippet}
{#snippet refreshIcon()}<RefreshCw class="h-4 w-4" />{/snippet}
{#snippet swatchIcon()}<SwatchBook class="h-4 w-4" />{/snippet}
{#snippet imagesIcon()}<Images class="h-4 w-4" />{/snippet}
{#snippet brushIcon()}<Brush class="h-4 w-4" />{/snippet}
{#snippet uploadIcon()}<UploadCloud class="h-4 w-4" />{/snippet}
{#snippet gaugeIcon()}<Gauge class="h-4 w-4" />{/snippet}
{#snippet sirenIcon()}<Siren class="h-4 w-4" />{/snippet}

{#snippet launchMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(fileTextIcon, 'Release Brief')}
		{@render menuRow(clipboardIcon, 'Launch Checklist')}
		{@render menuRow(megaphoneIcon, 'Campaign Notes')}
		{@render menuRow(calendarIcon, 'Rollout Calendar')}
		{@render menuRow(cloudUploadIcon, 'Ship Build')}
	</div>
{/snippet}

{#snippet inboxMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(messageIcon, 'Client Feedback')}
		{@render menuRow(usersIcon, 'Team Requests')}
		{@render menuRow(badgeCheckIcon, 'Approval Notes')}
	</div>
{/snippet}

{#snippet flowsMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(gitBranchIcon, 'Trigger Map')}
		{@render menuRow(webhookIcon, 'Webhook Runs')}
		{@render menuRow(refreshIcon, 'Retry Queue')}
	</div>
{/snippet}

{#snippet assetsMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(swatchIcon, 'Brand Kit')}
		{@render menuRow(imagesIcon, 'Mockup Library')}
		{@render menuRow(brushIcon, 'Design Tokens')}
		{@render menuRow(uploadIcon, 'Export Queue')}
	</div>
{/snippet}

{#snippet statusMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(gaugeIcon, 'Activation')}
		{@render menuRow(chartIcon, 'Conversion')}
		{@render menuRow(sirenIcon, 'Incidents')}
	</div>
{/snippet}

{#snippet islandCompact()}
	<span class="h-1.5 w-1.5 rounded-full bg-(--color-success)"></span>
	<span>9:41</span>
{/snippet}

{#snippet room2Panel()}
	<div
		class="relative min-h-64 overflow-hidden bg-[radial-gradient(circle_at_1px_1px,#dfe2e3_1px,transparent_1.5px)] bg-[size:4.8rem_4.8rem] px-7 py-8 md:px-12 md:py-10"
	>
		<div class="relative max-w-xl">
			<p class="text-[0.68rem] font-medium uppercase tracking-[0.24em] text-black/40">
				{ROOM_CONTENT['room-2'].eyebrow}
			</p>
			<h3 class="mt-3 text-3xl font-light tracking-[-0.055em] text-[#151515] md:text-5xl">
				{ROOM_CONTENT['room-2'].title}
			</h3>
			<p class="mt-4 max-w-md text-sm leading-6 text-black/55 md:text-base">
				{ROOM_CONTENT['room-2'].detail}
			</p>
			<div class="mt-8 flex items-center gap-3 text-xs font-medium text-black/50">
				<span class="size-2 rounded-full" style="background-color: {ROOM_CONTENT['room-2'].accent}"></span>
				drag any room to reorder
			</div>
		</div>
	</div>
{/snippet}

{#snippet generalPanel()}
	<div
		class="relative min-h-64 overflow-hidden bg-[radial-gradient(circle_at_1px_1px,#dfe2e3_1px,transparent_1.5px)] bg-[size:4.8rem_4.8rem] px-7 py-8 md:px-12 md:py-10"
	>
		<div class="relative max-w-xl">
			<p class="text-[0.68rem] font-medium uppercase tracking-[0.24em] text-black/40">
				{ROOM_CONTENT['general'].eyebrow}
			</p>
			<h3 class="mt-3 text-3xl font-light tracking-[-0.055em] text-[#151515] md:text-5xl">
				{ROOM_CONTENT['general'].title}
			</h3>
			<p class="mt-4 max-w-md text-sm leading-6 text-black/55 md:text-base">
				{ROOM_CONTENT['general'].detail}
			</p>
			<div class="mt-8 flex items-center gap-3 text-xs font-medium text-black/50">
				<span class="size-2 rounded-full" style="background-color: {ROOM_CONTENT['general'].accent}"></span>
				drag any room to reorder
			</div>
		</div>
	</div>
{/snippet}

{#snippet archivePanel()}
	<div
		class="relative min-h-64 overflow-hidden bg-[radial-gradient(circle_at_1px_1px,#dfe2e3_1px,transparent_1.5px)] bg-[size:4.8rem_4.8rem] px-7 py-8 md:px-12 md:py-10"
	>
		<div class="relative max-w-xl">
			<p class="text-[0.68rem] font-medium uppercase tracking-[0.24em] text-black/40">
				{ROOM_CONTENT['archive'].eyebrow}
			</p>
			<h3 class="mt-3 text-3xl font-light tracking-[-0.055em] text-[#151515] md:text-5xl">
				{ROOM_CONTENT['archive'].title}
			</h3>
			<p class="mt-4 max-w-md text-sm leading-6 text-black/55 md:text-base">
				{ROOM_CONTENT['archive'].detail}
			</p>
			<div class="mt-8 flex items-center gap-3 text-xs font-medium text-black/50">
				<span class="size-2 rounded-full" style="background-color: {ROOM_CONTENT['archive'].accent}"></span>
				drag any room to reorder
			</div>
		</div>
	</div>
{/snippet}

<svelte:head><title>Blocks A — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Blocks A</h1>
<p class="mt-2 text-sm text-neutral-500">
	Dynamic island, command palette, morphing search, expandable action bar, overflow actions,
	expandable tabs and morphing tabs.
</p>

<div class="mt-10 flex flex-col gap-16">
	<section class="flex flex-col items-center gap-3">
		<h2 class="text-sm text-neutral-500">Dynamic island</h2>
		<div class="flex w-full flex-col items-center gap-4">
			<!-- Fixed-height, top-aligned zone: the island stays pinned at the top
			     like under a notch and unfurls downward into reserved space. -->
			<div class="flex h-32 w-full items-start justify-center pt-2">
				<DynamicIsland view={islandView} compact={islandCompact}>
					<DynamicIslandView id="call" class="gap-4">
						<div class="flex flex-col whitespace-nowrap">
							<span class="text-[11px] uppercase tracking-wider opacity-60">
								Incoming call
							</span>
							<span class="text-sm font-medium">Saurabh</span>
						</div>
						<div class="flex items-center gap-2">
							<button
								type="button"
								aria-label="Decline"
								onclick={() => (islandView = null)}
								class="flex h-8 w-8 items-center justify-center rounded-full bg-destructive text-white"
							>
								<PhoneOff class="h-3.5 w-3.5" />
							</button>
							<button
								type="button"
								aria-label="Accept"
								onclick={() => (islandView = null)}
								class="flex h-8 w-8 items-center justify-center rounded-full bg-(--color-success) text-white"
							>
								<Phone class="h-3.5 w-3.5" />
							</button>
						</div>
					</DynamicIslandView>

					<DynamicIslandView id="timer" class="gap-3">
						<Timer class="h-4 w-4 text-(--color-warning)" />
						<span class="text-[11px] uppercase tracking-wider opacity-60">Timer</span>
						<NumberTicker
							value={seconds}
							format={formatClock}
							startOnView={false}
							duration={0.5}
							class="text-sm font-medium"
						/>
					</DynamicIslandView>

					<DynamicIslandView id="music" class="gap-3">
						<span
							class="flex h-7 w-7 items-center justify-center rounded-full bg-background/15"
						>
							<Music class="h-3.5 w-3.5" />
						</span>
						<div class="flex flex-col whitespace-nowrap text-left">
							<span class="text-xs font-medium leading-tight">Midnight City</span>
							<span class="text-[11px] opacity-60">M83</span>
						</div>
						<span class="flex h-4 items-end gap-0.5" aria-hidden="true">
							{#each BAR_DELAYS as delay (delay)}
								<span
									class="blocks-eq-bar h-full w-0.5 origin-bottom rounded-full bg-(--color-success)"
									style="animation-delay: {delay}ms;"
								></span>
							{/each}
						</span>
					</DynamicIslandView>
				</DynamicIsland>
			</div>

			<div class="flex flex-wrap items-center justify-center gap-2">
				<button
					type="button"
					onclick={() => (islandView = 'call')}
					class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground"
				>
					Call
				</button>
				<button
					type="button"
					onclick={() => {
						seconds = 154;
						islandView = 'timer';
					}}
					class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground"
				>
					Timer
				</button>
				<button
					type="button"
					onclick={() => (islandView = 'music')}
					class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground"
				>
					Music
				</button>
				<button
					type="button"
					onclick={() => (islandView = null)}
					class="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-muted-foreground"
				>
					Dismiss
				</button>
			</div>
		</div>
	</section>

	<section class="flex flex-col items-start gap-3">
		<h2 class="text-sm text-neutral-500">Command palette</h2>
		<button
			type="button"
			onclick={() => (paletteOpen = true)}
			class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground press hover:border-(--color-border-strong)"
		>
			Open command palette
		</button>
		<p class="text-sm text-muted-foreground">
			Press
			<kbd
				class="rounded border border-border bg-card px-1.5 py-0.5 text-xs text-foreground"
			>
				⌘ J
			</kbd>
			(or
			<kbd
				class="rounded border border-border bg-card px-1.5 py-0.5 text-xs text-foreground"
			>
				Ctrl J
			</kbd>) to open.
		</p>
		<CommandPalette
			bind:open={paletteOpen}
			shortcut="j"
			recent
			items={paletteItems}
		/>
	</section>

	<section class="flex flex-col items-start gap-3">
		<h2 class="text-sm text-neutral-500">Morphing search</h2>
		<div class="flex w-full max-w-[22rem] items-center gap-3">
			<MorphingSearch items={searchItems} placeholder="Find components" />
			<MorphingSearch items={searchItems} placeholder="Find components" shortcut="" iconOnly />
		</div>
	</section>

	<section class="flex flex-col items-center gap-3">
		<h2 class="text-sm text-neutral-500">Expandable action bar</h2>
		<div class="flex min-h-72 w-full flex-col items-center justify-center gap-6">
			<div class="flex min-h-24 w-full items-center justify-center">
				<ExpandableActionBar
					items={[
						{ id: 'send', label: 'Send', icon: sendIcon, shortcut: 'S', active: barActiveId === 'send' },
						{ id: 'copy', label: 'Copy', icon: copyIcon, shortcut: 'C', active: barActiveId === 'copy' },
						{ id: 'download', label: 'Export', icon: downloadIcon, shortcut: 'E', active: barActiveId === 'download' },
						{ id: 'archive', label: 'Archive', icon: archiveIcon, active: barActiveId === 'archive' },
						{ id: 'alerts', label: 'Alerts', icon: bellIcon, badge: '3', active: barActiveId === 'alerts' },
						{ id: 'settings', label: 'Settings', icon: settingsIcon, active: barActiveId === 'settings' }
					]}
					bind:expanded={barExpanded}
					activeId={barActiveId}
					onAction={(item) => (barActiveId = item.id)}
					classNames={{ item: 'group' }}
				/>
			</div>
			<button
				type="button"
				onclick={() => (barExpanded = !barExpanded)}
				class="relative flex h-9 w-[110px] items-center justify-center overflow-hidden rounded-full border border-border bg-card text-xs font-medium text-foreground transition-colors hover:border-(--color-border-strong)"
			>
				{barExpanded ? 'Collapse' : 'Expand'}
			</button>
		</div>
	</section>

	<section class="flex flex-col items-center gap-3">
		<h2 class="text-sm text-neutral-500">Overflow actions</h2>
		<div class="flex w-full items-center justify-center">
			<OverflowActions
				primaryActions={[
					{ id: 'preview', label: 'Preview', icon: eyeIcon },
					{ id: 'pin', label: 'Pin', icon: pinIcon }
				]}
				overflowActions={[
					{ id: 'branch', label: 'Branch', icon: branchIcon },
					{ id: 'schedule', label: 'Schedule', icon: scheduleIcon }
				]}
				bind:expanded={overflowExpanded}
				openLabel="Open action rail"
				closeLabel="Collapse action rail"
			/>
		</div>
	</section>

	<section class="flex flex-col items-center gap-3">
		<h2 class="text-sm text-neutral-500">Expandable tabs</h2>
		<div class="flex min-h-88 w-full items-end justify-center">
			<ExpandableTabs
				items={[
					{ id: 'launch', label: 'Launch', icon: rocketIcon, content: launchMenu },
					{ id: 'inbox', label: 'Inbox', icon: inboxIcon, content: inboxMenu },
					{ id: 'flows', label: 'Flows', icon: workflowIcon, content: flowsMenu },
					{ id: 'assets', label: 'Assets', icon: packageIcon, content: assetsMenu },
					{ id: 'status', label: 'Status', icon: chartIcon, content: statusMenu }
				]}
			/>
		</div>
	</section>

	<section class="flex flex-col items-center gap-3">
		<h2 class="text-sm text-neutral-500">Morphing tabs</h2>
		<div
			class="flex w-full min-w-0 items-center justify-center bg-[#242424] p-3 md:p-8"
		>
			<MorphingTabs
				items={roomOrder.flatMap((id) => {
					const content =
						id === 'room-2' ? room2Panel : id === 'general' ? generalPanel : archivePanel;
					return [{ id, label: ROOM_CONTENT[id].title, content }];
				})}
				bind:value={roomValue}
				onOrderChange={(ids) => (roomOrder = ids)}
				onClose={(id) => {
					roomOrder = roomOrder.filter((roomId) => roomId !== id);
					if (id === roomValue) roomValue = roomOrder[0] ?? null;
				}}
				ariaLabel="Rooms"
				class="w-full max-w-5xl"
			/>
		</div>
	</section>
</div>

<style>
	.blocks-eq-bar {
		animation: blocks-eq 1.1s ease-in-out infinite;
	}
	@keyframes blocks-eq {
		0%,
		100% {
			transform: scaleY(0.4);
		}
		25% {
			transform: scaleY(1);
		}
		50% {
			transform: scaleY(0.55);
		}
		75% {
			transform: scaleY(0.9);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.blocks-eq-bar {
			animation: none;
			transform: scaleY(0.6);
		}
	}
</style>
