<script lang="ts">
	const SLUGS = new Set(['dynamic-island','command-palette','morphing-search','morphing-search-chips','expandable-action-bar','overflow-actions','expandable-tabs','morphing-tabs','swipe-deck','swipeable-list','notification-stack','infinite-masonry','project-folder','card-folder']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => { matched = SLUGS.has(slug); });

	import {
		Archive,
		Bell,
		Blocks,
		BookOpen,
		Bot,
		CalendarClock,
		Check,
		ChevronRight,
		Clock3,
		Copy,
		Download,
		Eye,
		FileText,
		FolderOpen,
		GitBranch,
		Home,
		Inbox,
		Mail,
		Music,
		Palette,
		Phone,
		PhoneOff,
		Pin,
		Plus,
		Rocket,
		RotateCcw,
		RotateCw,
		Send,
		Settings,
		Timer,
		Trash2,
		User,
		UserRound,
		Workflow
	} from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import CardFolder from '$lib/components/motion/card-folder.svelte';
	import CommandPalette from '$lib/components/motion/command-palette.svelte';
	import DynamicIsland from '$lib/components/motion/dynamic-island.svelte';
	import DynamicIslandView from '$lib/components/motion/dynamic-island-view.svelte';
	import ExpandableActionBar from '$lib/components/motion/expandable-action-bar.svelte';
	import ExpandableTabs from '$lib/components/motion/expandable-tabs.svelte';
	import InfiniteMasonry from '$lib/components/motion/infinite-masonry.svelte';
	import MorphingSearch from '$lib/components/motion/morphing-search.svelte';
	import MorphingSearchChips from '$lib/components/motion/morphing-search-chips.svelte';
	import MorphingTabs from '$lib/components/motion/morphing-tabs.svelte';
	import NotificationStack from '$lib/components/motion/notification-stack.svelte';
	import type { NotificationStackItem } from '$lib/components/motion/notification-stack.svelte';
	import NumberTicker from '$lib/components/motion/number-ticker.svelte';
	import OverflowActions from '$lib/components/motion/overflow-actions.svelte';
	import ProjectFolder from '$lib/components/motion/project-folder.svelte';
	import type { ProjectFolderPreview } from '$lib/components/motion/project-folder.svelte';
	import SwipeDeck from '$lib/components/motion/swipe-deck.svelte';
	import type { SwipeDeckItem } from '$lib/components/motion/swipe-deck.svelte';
	import SwipeableList from '$lib/components/motion/swipeable-list.svelte';
	import type { SwipeableListItem, SwipeAction } from '$lib/components/motion/swipeable-list.svelte';

	// Dynamic island
	type IslandView = 'call' | 'timer' | 'music' | null;
	let islandView = $state<IslandView>('music');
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

	// Expandable action bar / overflow actions
	let barExpanded = $state(false);
	let barActiveId = $state('send');
	let overflowExpanded = $state(false);

	// Morphing tabs
	const ROOM_CONTENT: Record<string, { eyebrow: string; title: string; detail: string; accent: string }> = {
		'room-2': { eyebrow: 'quiet focus', title: 'Room 2', detail: 'A small space for the work that needs a little more air around it.', accent: '#db5b2f' },
		general: { eyebrow: 'shared space', title: 'General', detail: 'The common room for notes, links and ideas.', accent: '#1bb273' },
		archive: { eyebrow: 'kept close', title: 'Archive', detail: 'Past rooms stay available without competing with the conversations in motion.', accent: '#7a6de2' }
	};
	let roomOrder = $state<string[]>(Object.keys(ROOM_CONTENT));
	let roomValue = $state<string | null>('room-2');

	// Swipe deck
	type Stay = SwipeDeckItem & { place: string; price: string; gradient: string };
	const stays: Stay[] = [
		{ id: 'lake-cabin', label: 'Lake Cabin', place: 'Lofoten, Norway', price: '$180 night', gradient: 'from-emerald-400 to-teal-700' },
		{ id: 'studio-loft', label: 'Studio Loft', place: 'Lisbon, Portugal', price: '$95 night', gradient: 'from-sky-400 to-indigo-600' },
		{ id: 'concrete-house', label: 'Concrete House', place: 'Valencia, Spain', price: '$240 night', gradient: 'from-orange-300 to-rose-500' }
	];

	// Swipeable list
	const leftActions: SwipeAction[] = [
		{ id: 'done', label: 'Done', icon: checkIcon, tone: 'success' },
		{ id: 'pin', label: 'Pin', icon: pinIcon, tone: 'primary' }
	];
	const rightActions: SwipeAction[] = [
		{ id: 'later', label: 'Later', icon: clockIcon, tone: 'warning' },
		{ id: 'trash', label: 'Trash', icon: trashIcon, tone: 'danger' }
	];
	const initialQueueItems: SwipeableListItem[] = [
		{ id: 'brief', title: 'Launch brief', description: 'Finalize the announcement copy', meta: '9:41', leading: fileLeading, leftActions, rightActions },
		{ id: 'feedback', title: 'Client feedback', description: 'Three comments need a response', meta: '11:08', leading: mailLeading, leftActions, rightActions },
		{ id: 'review', title: 'Design review', description: 'Check spacing before handoff', meta: '13:20', leading: userLeading, leftActions, rightActions }
	];
	let queueItems = $state<SwipeableListItem[]>(initialQueueItems);
	let lastAction = $state('Ready');

	// Notification stack
	const notifications: NotificationStackItem[] = [
		{ id: 'import-failed', title: 'Orders import failed', description: '42s · TimeoutError at Step 2', trailing: retryTrailing },
		{ id: 'sla-breach', title: 'SLA breach', description: '2m 11s · Data enrichment' },
		{ id: 'sync-fixed', title: 'Product sync auto-fixed', description: '5m · 404 on GET /products' }
	];

	// Infinite masonry
	type GalleryItem = { id: string; title: string; category: string; gradient: string; imageHeight: number };
	const galleryItems: GalleryItem[] = [
		{ id: 'soft-geometry', title: 'Soft geometry', category: 'Architecture', gradient: 'from-rose-300 to-orange-200', imageHeight: 190 },
		{ id: 'open-horizon', title: 'Open horizon', category: 'Landscape', gradient: 'from-sky-300 to-teal-200', imageHeight: 140 },
		{ id: 'working-rhythm', title: 'Working rhythm', category: 'Workspace', gradient: 'from-emerald-300 to-lime-200', imageHeight: 170 },
		{ id: 'shared-table', title: 'Shared table', category: 'Studio', gradient: 'from-amber-200 to-rose-200', imageHeight: 150 }
	];

	// Project folder
	const folderPreviews: ProjectFolderPreview[] = [
		{ id: 'moss', content: mossPreview },
		{ id: 'clay', content: clayPreview },
		{ id: 'sky', content: skyPreview }
	];

	// Card folder
	let detailsVisible = $state(false);
	const CARD_NUMBER = '3745 6987 4096 0806';
	const MASKED_CARD_NUMBER = '•••• •••• •••• 0806';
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
{#snippet fileTextIcon()}<FileText class="h-4 w-4" />{/snippet}
{#snippet calendarIcon()}<CalendarClock class="h-4 w-4" />{/snippet}
{#snippet mailIcon()}<Mail class="h-4 w-4" />{/snippet}
{#snippet usersIcon()}<UserRound class="h-4 w-4" />{/snippet}
{#snippet webhookIcon()}<GitBranch class="h-4 w-4" />{/snippet}
{#snippet refreshIcon()}<RotateCcw class="h-4 w-4" />{/snippet}
{#snippet checkIcon()}<Check class="h-4 w-4" />{/snippet}
{#snippet clockIcon()}<Clock3 class="h-4 w-4" />{/snippet}
{#snippet trashIcon()}<Trash2 class="h-4 w-4" />{/snippet}

{#snippet menuRow(icon: Snippet, label: string)}
	<button type="button" class="flex h-8 w-full items-center gap-3 rounded-full px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted">
		<span class="text-muted-foreground">{@render icon()}</span>
		<span class="flex-1">{label}</span>
		<ChevronRight class="h-4 w-4 text-muted-foreground" />
	</button>
{/snippet}

{#snippet launchMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(fileTextIcon, 'Release Brief')}
		{@render menuRow(calendarIcon, 'Rollout Calendar')}
	</div>
{/snippet}
{#snippet inboxMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(mailIcon, 'Client Feedback')}
		{@render menuRow(usersIcon, 'Team Requests')}
	</div>
{/snippet}
{#snippet flowsMenu()}
	<div class="flex w-[17.125rem] flex-col gap-0.5">
		{@render menuRow(webhookIcon, 'Trigger Map')}
		{@render menuRow(refreshIcon, 'Retry Queue')}
	</div>
{/snippet}

{#snippet islandCompact()}
	<span class="h-1.5 w-1.5 rounded-full bg-(--color-success)"></span>
	<span>9:41</span>
{/snippet}

{#snippet roomPanel(eyebrow: string, title: string, detail: string, accent: string)}
	<div class="relative min-h-40 overflow-hidden bg-[radial-gradient(circle_at_1px_1px,#dfe2e3_1px,transparent_1.5px)] bg-[size:4.8rem_4.8rem] px-6 py-6">
		<p class="text-[0.68rem] font-medium uppercase tracking-[0.24em] text-black/40">{eyebrow}</p>
		<h3 class="mt-2 text-2xl font-light tracking-[-0.055em] text-[#151515]">{title}</h3>
		<p class="mt-3 max-w-md text-sm leading-6 text-black/55">{detail}</p>
		<div class="mt-5 flex items-center gap-3 text-xs font-medium text-black/50">
			<span class="size-2 rounded-full" style="background-color: {accent}"></span>
			drag any room to reorder
		</div>
	</div>
{/snippet}
{#snippet room2Panel()}{@render roomPanel(ROOM_CONTENT['room-2'].eyebrow, ROOM_CONTENT['room-2'].title, ROOM_CONTENT['room-2'].detail, ROOM_CONTENT['room-2'].accent)}{/snippet}
{#snippet generalPanel()}{@render roomPanel(ROOM_CONTENT['general'].eyebrow, ROOM_CONTENT['general'].title, ROOM_CONTENT['general'].detail, ROOM_CONTENT['general'].accent)}{/snippet}
{#snippet archivePanel()}{@render roomPanel(ROOM_CONTENT['archive'].eyebrow, ROOM_CONTENT['archive'].title, ROOM_CONTENT['archive'].detail, ROOM_CONTENT['archive'].accent)}{/snippet}

{#snippet stayCard(stay: Stay)}
	<div class="relative size-full bg-gradient-to-br {stay.gradient}">
		<div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white">
			<p class="text-sm font-semibold">{stay.label}</p>
			<p class="text-xs text-white/80">{stay.place} · {stay.price}</p>
		</div>
	</div>
{/snippet}

{#snippet fileLeading()}
	<div class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"><FileText class="h-4 w-4" /></div>
{/snippet}
{#snippet mailLeading()}
	<div class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"><Mail class="h-4 w-4" /></div>
{/snippet}
{#snippet userLeading()}
	<div class="grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground"><UserRound class="h-4 w-4" /></div>
{/snippet}
{#snippet retryTrailing()}
	<span class="inline-flex items-center gap-1 text-amber-500 dark:text-amber-400"><RotateCw class="h-3.5 w-3.5" aria-hidden="true" />2</span>
{/snippet}

{#snippet galleryCard(item: GalleryItem)}
	<figure class="overflow-hidden rounded-2xl border border-border bg-card">
		<div class="relative w-full overflow-hidden bg-gradient-to-br {item.gradient}" style="height: {item.imageHeight}px;"></div>
		<figcaption class="flex items-start justify-between gap-3 p-3">
			<p class="text-sm font-medium text-foreground">{item.title}</p>
			<p class="shrink-0 text-[11px] tracking-wider text-muted-foreground uppercase">{item.category}</p>
		</figcaption>
	</figure>
{/snippet}

{#snippet folderTile(colorClass: string, mark: string)}
	<span class="relative block h-full w-full {colorClass}">
		<span class="absolute top-2 left-2 h-1.5 w-6 rounded-full bg-black/15"></span>
		<span class="absolute right-2 bottom-2 text-sm font-medium text-black/50">{mark}</span>
	</span>
{/snippet}
{#snippet mossPreview()}{@render folderTile('bg-emerald-200', 'A')}{/snippet}
{#snippet clayPreview()}{@render folderTile('bg-orange-200', 'B')}{/snippet}
{#snippet skyPreview()}{@render folderTile('bg-sky-200', 'C')}{/snippet}

{#snippet cardArtwork()}
	<span class="relative block h-full w-full overflow-hidden bg-[linear-gradient(135deg,#383a38_0%,#202120_48%,#111211_100%)] p-4 text-white">
		<span class="flex flex-col gap-2">
			<span class="text-[11px] font-medium tracking-[0.22em] text-white/55 uppercase">Saurabh Chauhan</span>
			<span class="font-mono text-xs tracking-[0.13em] text-white/90">{detailsVisible ? CARD_NUMBER : MASKED_CARD_NUMBER}</span>
		</span>
		<span class="absolute bottom-[9%] left-[6%] flex items-center gap-2 text-lg font-medium tracking-[-0.04em]">beUI</span>
		<span class="absolute right-[7%] bottom-[10%] flex items-end gap-5">
			<span class="flex flex-col gap-1">
				<span class="text-[11px] font-medium tracking-[0.16em] text-white/40 uppercase">Expiry</span>
				<span class="text-xs font-medium text-white/90 tabular-nums">08/29</span>
			</span>
			<span class="flex flex-col gap-1">
				<span class="text-[11px] font-medium tracking-[0.16em] text-white/40 uppercase">CVV</span>
				<span class="font-mono text-xs font-medium text-white/90">{detailsVisible ? '123' : '•••'}</span>
			</span>
		</span>
	</span>
{/snippet}

{#if slug === 'dynamic-island'}
	<div class="flex w-full flex-col items-center gap-4">
		<div class="flex h-32 w-full items-start justify-center pt-2">
			<DynamicIsland view={islandView} compact={islandCompact}>
				<DynamicIslandView id="call" class="gap-4">
					<div class="flex flex-col whitespace-nowrap">
						<span class="text-[11px] uppercase tracking-wider opacity-60">Incoming call</span>
						<span class="text-sm font-medium">Saurabh</span>
					</div>
					<div class="flex items-center gap-2">
						<button type="button" aria-label="Decline" onclick={() => (islandView = null)} class="flex h-8 w-8 items-center justify-center rounded-full bg-destructive text-white"><PhoneOff class="h-3.5 w-3.5" /></button>
						<button type="button" aria-label="Accept" onclick={() => (islandView = null)} class="flex h-8 w-8 items-center justify-center rounded-full bg-(--color-success) text-white"><Phone class="h-3.5 w-3.5" /></button>
					</div>
				</DynamicIslandView>
				<DynamicIslandView id="timer" class="gap-3">
					<Timer class="h-4 w-4 text-(--color-warning)" />
					<span class="text-[11px] uppercase tracking-wider opacity-60">Timer</span>
					<NumberTicker value={seconds} format={formatClock} startOnView={false} duration={0.5} class="text-sm font-medium" />
				</DynamicIslandView>
				<DynamicIslandView id="music" class="gap-3">
					<span class="flex h-7 w-7 items-center justify-center rounded-full bg-background/15"><Music class="h-3.5 w-3.5" /></span>
					<div class="flex flex-col whitespace-nowrap text-left">
						<span class="text-xs font-medium leading-tight">Midnight City</span>
						<span class="text-[11px] opacity-60">M83</span>
					</div>
					<span class="flex h-4 items-end gap-0.5" aria-hidden="true">
						{#each BAR_DELAYS as delay (delay)}
							<span class="blocks-eq-bar h-full w-0.5 origin-bottom rounded-full bg-(--color-success)" style="animation-delay: {delay}ms;"></span>
						{/each}
					</span>
				</DynamicIslandView>
			</DynamicIsland>
		</div>
		<div class="flex flex-wrap items-center justify-center gap-2">
			<button type="button" onclick={() => (islandView = 'call')} class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground">Call</button>
			<button type="button" onclick={() => { seconds = 154; islandView = 'timer'; }} class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground">Timer</button>
			<button type="button" onclick={() => (islandView = 'music')} class="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground">Music</button>
			<button type="button" onclick={() => (islandView = null)} class="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-muted-foreground">Dismiss</button>
		</div>
	</div>
{:else if slug === 'command-palette'}
	<div class="flex flex-col items-start gap-3">
		<button type="button" onclick={() => (paletteOpen = true)} class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground press hover:border-(--color-border-strong)">Open command palette</button>
		<CommandPalette bind:open={paletteOpen} shortcut="j" recent items={paletteItems} />
	</div>
{:else if slug === 'morphing-search'}
	<div class="flex w-full max-w-[22rem] items-center gap-3">
		<MorphingSearch items={searchItems} />
	</div>
{:else if slug === 'morphing-search-chips'}
	<div class="relative flex h-72 w-full max-w-2xl flex-col justify-end overflow-hidden rounded-3xl border border-border bg-muted/40 p-4">
		<MorphingSearchChips class="mx-auto" label="Search inspiration" defaultChips={['onboarding']} defaultRecents={['dashboards', 'empty states', 'pricing pages']} storageKey="beui:morphing-search-chips:recents" maxChips={4} suggestions={['dashboards', 'data tables', 'dark mode', 'empty states', 'onboarding', 'pricing pages', 'settings', 'sign in']} />
	</div>
{:else if slug === 'expandable-action-bar'}
	<div class="flex w-full flex-col items-center gap-5">
		<ExpandableActionBar items={[
			{ id: 'send', label: 'Send', icon: sendIcon, shortcut: 'S', active: barActiveId === 'send' },
			{ id: 'copy', label: 'Copy', icon: copyIcon, shortcut: 'C', active: barActiveId === 'copy' },
			{ id: 'download', label: 'Export', icon: downloadIcon, shortcut: 'E', active: barActiveId === 'download' },
			{ id: 'archive', label: 'Archive', icon: archiveIcon, active: barActiveId === 'archive' },
			{ id: 'alerts', label: 'Alerts', icon: bellIcon, badge: '3', active: barActiveId === 'alerts' },
			{ id: 'settings', label: 'Settings', icon: settingsIcon, active: barActiveId === 'settings' }
		]} bind:expanded={barExpanded} activeId={barActiveId} onAction={(item) => (barActiveId = item.id)} classNames={{ item: 'group' }} />
		<button type="button" onclick={() => (barExpanded = !barExpanded)} class="relative flex h-9 w-[110px] items-center justify-center overflow-hidden rounded-full border border-border bg-card text-xs font-medium text-foreground transition-colors hover:border-(--color-border-strong)">{barExpanded ? 'Collapse' : 'Expand'}</button>
	</div>
{:else if slug === 'overflow-actions'}
	<div class="flex w-full items-center justify-center">
		<OverflowActions primaryActions={[
			{ id: 'preview', label: 'Preview', icon: eyeIcon },
			{ id: 'pin', label: 'Pin', icon: pinIcon }
		]} overflowActions={[
			{ id: 'branch', label: 'Branch', icon: branchIcon },
			{ id: 'schedule', label: 'Schedule', icon: scheduleIcon }
		]} bind:expanded={overflowExpanded} openLabel="Open action rail" closeLabel="Collapse action rail" />
	</div>
{:else if slug === 'expandable-tabs'}
	<div class="flex min-h-72 w-full items-end justify-center">
		<ExpandableTabs items={[
			{ id: 'launch', label: 'Launch', icon: rocketIcon, content: launchMenu },
			{ id: 'inbox', label: 'Inbox', icon: inboxIcon, content: inboxMenu },
			{ id: 'flows', label: 'Flows', icon: workflowIcon, content: flowsMenu }
		]} />
	</div>
{:else if slug === 'morphing-tabs'}
	<div class="flex w-full min-w-0 items-center justify-center bg-[#242424] p-3">
		<MorphingTabs items={roomOrder.flatMap((id) => {
			const content = id === 'room-2' ? room2Panel : id === 'general' ? generalPanel : archivePanel;
			return [{ id, label: ROOM_CONTENT[id].title, content }];
		})} bind:value={roomValue} onOrderChange={(ids) => (roomOrder = ids)} onClose={(id) => { roomOrder = roomOrder.filter((roomId) => roomId !== id); if (id === roomValue) roomValue = roomOrder[0] ?? null; }} ariaLabel="Rooms" class="w-full max-w-3xl" />
	</div>
{:else if slug === 'swipe-deck'}
	<div class="flex w-full items-center justify-center">
		<SwipeDeck items={stays} renderCard={stayCard} />
	</div>
{:else if slug === 'swipeable-list'}
	<div class="flex w-full items-center justify-center">
		<div class="w-full max-w-sm rounded-3xl border border-border bg-background p-2 shadow-2xl">
			<div class="mb-3 flex items-center justify-between px-2">
				<div>
					<p class="text-sm font-medium text-foreground">Priority queue</p>
					<p class="text-xs text-muted-foreground">{lastAction}</p>
				</div>
				<button type="button" onclick={() => { queueItems = initialQueueItems; lastAction = 'Queue restored'; }} class="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"><RotateCcw class="h-3.5 w-3.5" />Reset</button>
			</div>
			<SwipeableList items={queueItems} onAction={(payload) => {
				const actionLabel = typeof payload.action.label === 'string' ? payload.action.label : '';
				const itemTitle = typeof payload.item.title === 'string' ? payload.item.title : '';
				lastAction = `${actionLabel} · ${itemTitle}`;
				if (payload.action.id === 'trash') queueItems = queueItems.filter((entry) => entry.id !== payload.item.id);
			}} />
			<div class="mt-3 mb-1 flex items-center justify-between px-2 text-[11px] font-medium text-muted-foreground">
				<span>{queueItems.length} open</span>
				<span>Today</span>
			</div>
		</div>
	</div>
{:else if slug === 'notification-stack'}
	<div class="flex w-full items-center justify-center pt-52 pb-6">
		<NotificationStack items={notifications} />
	</div>
{:else if slug === 'infinite-masonry'}
	<div class="w-full max-w-2xl">
		<InfiniteMasonry items={galleryItems} getItemKey={(item) => item.id} renderItem={galleryCard} onLoadMore={() => {}} hasMore={false} loading={false} estimateSize={(item) => item.imageHeight + 66} ariaLabel="Visual inspiration gallery" class="h-96" />
	</div>
{:else if slug === 'project-folder'}
	<div class="flex min-h-64 w-full items-center justify-center px-6 py-8">
		<ProjectFolder title="Brand direction" description="Updated recently" count={3} previews={folderPreviews} onClick={() => {}} />
	</div>
{:else if slug === 'card-folder'}
	<div class="flex min-h-64 w-full items-center justify-center px-6 py-8">
		<CardFolder title="Saurabh Chauhan" cardNumber={CARD_NUMBER} expiry="08/29" cvv="123" bind:detailsVisible card={cardArtwork} />
	</div>
{/if}

<style>
	.blocks-eq-bar {
		animation: blocks-eq 1.1s ease-in-out infinite;
	}
	@keyframes blocks-eq {
		0%, 100% { transform: scaleY(0.4); }
		25% { transform: scaleY(1); }
		50% { transform: scaleY(0.55); }
		75% { transform: scaleY(0.9); }
	}
	@media (prefers-reduced-motion: reduce) {
		.blocks-eq-bar { animation: none; transform: scaleY(0.6); }
	}
</style>
