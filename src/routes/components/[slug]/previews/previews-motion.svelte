<script lang="ts">
	import {
		ArrowRight,
		ArrowUpRight,
		Bell,
		Braces,
		Building2,
		Calendar,
		Check,
		ChevronRight,
		ChevronsUpDown,
		Circle,
		CircleUserRound,
		Command,
		Compass,
		Crown,
		FileCode2,
		FileJson2,
		FileText,
		Heart,
		Home,
		Inbox,
		Layers,
		LayoutGrid,
		ListTodo,
		Mail,
		Music,
		Palette,
		PanelLeft,
		Play,
		Plus,
		QrCode as QrCodeIcon,
		Rocket,
		Search,
		Settings,
		Sparkles,
		Target,
		X
	} from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import ActionSwapButton from '$lib/components/motion/action-swap/action-swap-button.svelte';
	import ActionSwapRollButton from '$lib/components/motion/action-swap/action-swap-roll-button.svelte';
	import type { ActionSwapItem } from '$lib/components/motion/action-swap/types';
	import AnimatedSidebarProvider from '$lib/components/motion/animated-sidebar.svelte';
	import AnimatedSidebar from '$lib/components/motion/animated-sidebar/sidebar.svelte';
	import AnimatedSidebarClose from '$lib/components/motion/animated-sidebar/close.svelte';
	import AnimatedSidebarContent from '$lib/components/motion/animated-sidebar/content.svelte';
	import AnimatedSidebarFooter from '$lib/components/motion/animated-sidebar/footer.svelte';
	import AnimatedSidebarGroup from '$lib/components/motion/animated-sidebar/group.svelte';
	import AnimatedSidebarGroupContent from '$lib/components/motion/animated-sidebar/group-content.svelte';
	import AnimatedSidebarGroupLabel from '$lib/components/motion/animated-sidebar/group-label.svelte';
	import AnimatedSidebarHeader from '$lib/components/motion/animated-sidebar/header.svelte';
	import AnimatedSidebarInset from '$lib/components/motion/animated-sidebar/inset.svelte';
	import AnimatedSidebarMenu from '$lib/components/motion/animated-sidebar/menu.svelte';
	import AnimatedSidebarMenuButton from '$lib/components/motion/animated-sidebar/menu-button.svelte';
	import AnimatedSidebarMenuItem from '$lib/components/motion/animated-sidebar/menu-item.svelte';
	import AnimatedSidebarMenuSub from '$lib/components/motion/animated-sidebar/menu-sub.svelte';
	import AnimatedSidebarMenuSubButton from '$lib/components/motion/animated-sidebar/menu-sub-button.svelte';
	import AnimatedSidebarMenuSubItem from '$lib/components/motion/animated-sidebar/menu-sub-item.svelte';
	import AnimatedSidebarRail from '$lib/components/motion/animated-sidebar/rail.svelte';
	import AnimatedSidebarTrigger from '$lib/components/motion/animated-sidebar/trigger.svelte';
	import AnimatedToastStack, {
		useAnimatedToastStack
	} from '$lib/components/motion/animated-toast-stack.svelte';
	import ArcPicker from '$lib/components/motion/arc-picker.svelte';
	import AspectRatio from '$lib/components/motion/aspect-ratio.svelte';
	import AspectRatioImage from '$lib/components/motion/aspect-ratio-image.svelte';
	import Bookshelf, { type BookshelfBook } from '$lib/components/motion/bookshelf.svelte';
	import BounceSidebar from '$lib/components/motion/bounce-sidebar.svelte';
	import StatefulButton, {
		type ButtonState
	} from '$lib/components/motion/button/stateful-button.svelte';
	import MagneticButton from '$lib/components/motion/button/magnetic-button.svelte';
	import MetallicButton from '$lib/components/motion/button/metallic-button.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import ChromaticTextReveal from '$lib/components/motion/chromatic-text-reveal.svelte';
	import ClickBurst from '$lib/components/motion/click-burst.svelte';
	import { confetti } from '$lib/components/motion/confetti.svelte';
	import CrashBalloon from '$lib/components/motion/crash-balloon.svelte';
	import CrashTower from '$lib/components/motion/crash-tower.svelte';
	import Dock from '$lib/components/motion/dock.svelte';
	import DockItem from '$lib/components/motion/dock-item.svelte';
	import DockSeparator from '$lib/components/motion/dock-separator.svelte';
	import ExpandableButton from '$lib/components/motion/expandable-button.svelte';
	import ExpandableChip from '$lib/components/motion/expandable-chip.svelte';
	import ExpandingArrowButton from '$lib/components/motion/expanding-arrow-button.svelte';
	import FileTree from '$lib/components/motion/file-tree.svelte';
	import HoldActionButton from '$lib/components/motion/hold-action-button.svelte';
	import ImageViewer from '$lib/components/motion/image-viewer.svelte';
	import Magnetic from '$lib/components/motion/magnetic.svelte';
	import MorphingLightbox from '$lib/components/motion/morphing-lightbox.svelte';
	import ImageViewerCaption from '$lib/components/motion/morphing-lightbox/caption.svelte';
	import ImageViewerClose from '$lib/components/motion/morphing-lightbox/close.svelte';
	import ImageViewerContent from '$lib/components/motion/morphing-lightbox/content.svelte';
	import ImageViewerCounter from '$lib/components/motion/morphing-lightbox/counter.svelte';
	import ImageViewerGallery from '$lib/components/motion/morphing-lightbox/gallery.svelte';
	import ImageViewerNext from '$lib/components/motion/morphing-lightbox/next.svelte';
	import ImageViewerPrevious from '$lib/components/motion/morphing-lightbox/previous.svelte';
	import ImageViewerThumbnail from '$lib/components/motion/morphing-lightbox/thumbnail.svelte';
	import Parallax from '$lib/components/motion/parallax.svelte';
	import PreviewRail from '$lib/components/motion/preview-rail.svelte';
	import AnimatedQrCode from '$lib/components/motion/qr-code.svelte';
	import ReactionPicker from '$lib/components/motion/reaction-picker.svelte';
	import ScrollProgress from '$lib/components/motion/scroll-progress.svelte';
	import ScrollReveal from '$lib/components/motion/scroll-reveal.svelte';
	import ScrollTo from '$lib/components/motion/scroll-to.svelte';
	import ShaderBackground from '$lib/components/motion/shader-background.svelte';
	import SharedLayoutBg from '$lib/components/motion/shared-layout-bg.svelte';
	import SharedLayoutBgItem from '$lib/components/motion/shared-layout-bg-item.svelte';
	import SlideActionButton from '$lib/components/motion/slide-action-button.svelte';
	import SmoothScroll from '$lib/components/motion/smooth-scroll.svelte';
	import SortableList from '$lib/components/motion/sortable-list.svelte';
	import SortableListGroup from '$lib/components/motion/sortable-list/group.svelte';
	import SortableListHandle from '$lib/components/motion/sortable-list/handle.svelte';
	import SortableListItem from '$lib/components/motion/sortable-list/item.svelte';
	import SortableListItemContent from '$lib/components/motion/sortable-list/item-content.svelte';
	import SortableListUndo from '$lib/components/motion/sortable-list/undo.svelte';
	import SortableStack from '$lib/components/motion/sortable-stack.svelte';
	import StatusIcon, { type StatusIconStatus } from '$lib/components/motion/status-icon.svelte';
	import Table from '$lib/components/motion/table/index.svelte';
	import type { TableColumn } from '$lib/components/motion/table/types.svelte';
	import TextCascade from '$lib/components/motion/text-cascade.svelte';
	import TextMorph from '$lib/components/motion/text-morph.svelte';
	import TextScramble from '$lib/components/motion/text-scramble.svelte';
	import TextShimmer from '$lib/components/motion/text-shimmer.svelte';
	import Timeline from '$lib/components/motion/timeline.svelte';
	import WaveReveal from '$lib/components/motion/wave-reveal.svelte';
	import { useSound } from '$lib/hooks/use-sound.svelte';
	import { pressSound } from '$lib/sounds/press';

	const SLUGS = new Set(['action-swap','action-swap-blur','action-swap-cascade','action-swap-roll','animated-sidebar','bounce-sidebar','aspect-ratio','animated-toast-stack','arc-picker','bookshelf','crash-balloon','crash-tower','dock','expanding-arrow-button','file-tree','hold-action-button','slide-action-button','image-viewer','morphing-lightbox','magnetic','metallic-button','magnetic-button','stateful-button','preview-rail','qr-code','wave-reveal','shader-background','shared-layout-bg','smooth-scroll','scroll-progress','scroll-reveal','scroll-to','parallax','sortable-list','sortable-stack','table','text-cascade','text-morph','text-scramble','text-shimmer','chromatic-text-reveal','status-icon','reaction-picker','confetti','click-burst','timeline','expandable-button','expandable-chip']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => { matched = SLUGS.has(slug); });

	const pillButtonClass =
		'inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring';

	// action-swap* (playground action-swap-roll: text items, press to advance)
	const ACTION_SWAP_ITEMS: ActionSwapItem[] = [
		{ id: 'idle', label: 'Save' },
		{ id: 'done', label: 'Saved' }
	];
	let pvActionSwap = $state<string | undefined>('idle');

	// animated-sidebar (playground sidebars)
	let pvSidebarActive = $state('People');
	let pvSidebarOpenSection = $state<string | null>(null);
	const sidebarDestinations: { label: string; icon: Snippet; children?: string[] }[] = [
		{ label: 'People', icon: peopleIcon, children: ['All people', 'Recent activity', 'Segments'] },
		{ label: 'Companies', icon: buildingIcon },
		{ label: 'Opportunities', icon: targetIcon, children: ['Pipeline', 'Forecast', 'Closed deals'] },
		{ label: 'Tasks', icon: todoIcon },
		{ label: 'Dashboard', icon: gridIcon }
	];

	// bounce-sidebar (playground sidebars)
	let pvBounceActive = $state('components');
	const bounceDestinations = [
		{ id: 'overview', label: 'Overview' },
		{ id: 'components', label: 'Components' },
		{ id: 'motion', label: 'Motion' },
		{ id: 'templates', label: 'Templates' },
		{ id: 'changelog', label: 'Changelog' }
	];

	// aspect-ratio
	const ASPECT_PHOTO =
		'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80';
	let pvAspectRatio = $state(16 / 9);
	const ASPECT_RATIOS = [
		{ label: '16:9', value: 16 / 9 },
		{ label: '4:3', value: 4 / 3 },
		{ label: '1:1', value: 1 },
		{ label: '21:9', value: 21 / 9 }
	];

	// animated-toast-stack (playground table-toast) — one initial toast, kept open.
	const toastStack = useAnimatedToastStack({
		initialToasts: [
			{
				id: 'preview-published',
				status: 'success',
				title: 'Component published',
				description: 'Registry endpoint and raw source are available.',
				duration: 0
			}
		],
		defaultDuration: 3600,
		limit: 5
	});

	// arc-picker (playground motion-big)
	const ARC_OPTIONS = [
		{ value: 'dawn', label: 'Dawn' },
		{ value: 'morning', label: 'Morning' },
		{ value: 'midday', label: 'Midday' },
		{ value: 'afternoon', label: 'Afternoon' },
		{ value: 'golden-hour', label: 'Golden hour' },
		{ value: 'sunset', label: 'Sunset' },
		{ value: 'dusk', label: 'Dusk' },
		{ value: 'evening', label: 'Evening' },
		{ value: 'night', label: 'Night' },
		{ value: 'midnight', label: 'Midnight' }
	];
	let pvArcValue = $state('golden-hour');

	// bookshelf (playground motion-big)
	const BOOKS: BookshelfBook[] = [
		{ id: 'walden', title: 'Walden', author: 'Henry David Thoreau', color: '#5b6248', thickness: 38 },
		{ id: 'meditations', title: 'Meditations', author: 'Marcus Aurelius', color: '#2f3a4a', thickness: 34 },
		{ id: 'art-of-war', title: 'The Art of War', author: 'Sun Tzu', color: '#b5452f', thickness: 28 },
		{ id: 'middlemarch', title: 'Middlemarch', author: 'George Eliot', color: '#e3d7b8', thickness: 52 },
		{ id: 'moby-dick', title: 'Moby-Dick', author: 'Herman Melville', color: '#1f4e79', thickness: 48 },
		{ id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', color: '#3b3b3b', thickness: 36 },
		{ id: 'leaves-of-grass', title: 'Leaves of Grass', author: 'Walt Whitman', color: '#3f6b4f', thickness: 42 },
		{ id: 'the-odyssey', title: 'The Odyssey', author: 'Homer', color: '#7a3b2e', thickness: 46 }
	];

	// dock (playground dock-tree)
	let pvDockActive = $state('home');

	// hold / slide action buttons (playground action-buttons)
	let pvHoldConfirmed = $state(false);
	let pvSlideDone = $state(false);
	function confirmHold() {
		pvHoldConfirmed = true;
		setTimeout(() => (pvHoldConfirmed = false), 1800);
	}
	function completeSlide() {
		pvSlideDone = true;
		setTimeout(() => (pvSlideDone = false), 1800);
	}

	// image-viewer / morphing-lightbox (playground motion-big)
	const LIGHTBOX_IMAGES = [
		{
			id: 'architecture',
			src: 'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Sculptural architecture',
			width: 1600,
			height: 2000,
			caption: '01 / Form and light'
		},
		{
			id: 'landscape',
			src: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Open landscape',
			width: 1600,
			height: 2000,
			caption: '02 / A little room to breathe'
		},
		{
			id: 'workspace',
			src: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1600&h=2000&q=85',
			alt: 'Light-filled workspace',
			width: 1600,
			height: 2000,
			caption: '03 / Places to make things'
		}
	];

	// stateful-button (playground button-variants)
	let pvStatefulState = $state<ButtonState>('idle');
	function runStateful() {
		pvStatefulState = 'loading';
		setTimeout(() => {
			pvStatefulState = 'success';
			setTimeout(() => (pvStatefulState = 'idle'), 1800);
		}, 1400);
	}

	// preview-rail (playground dock-tree)
	const PREVIEW_RAIL_ITEMS = [
		{ id: 'dashboard', label: 'Dashboard', description: 'Return to your workspace overview and recent activity.' },
		{ id: 'components', label: 'Components', description: 'Browse motion primitives for React and Next.js.' },
		{ id: 'blocks', label: 'Blocks', description: 'Explore composed, product-ready interface blocks.' },
		{ id: 'playground', label: 'Playground', description: 'Tune motion values and preview behavior live.' },
		{ id: 'docs', label: 'Documentation', description: 'Read installation, usage, and API reference notes.' },
		{ id: 'changelog', label: 'Changelog', description: 'Review newly launched components and improvements.' }
	];

	// qr-code (playground qr-wave)
	let pvQrShown = $state(true);

	// wave-reveal (playground qr-wave)
	let pvWaveUpgraded = $state(false);

	// shared-layout-bg (playground stepper-shared)
	const SHARED_ITEMS = [
		{ title: 'Inbox', body: '12 unread threads, 3 mentions today.' },
		{ title: 'Drafts', body: '4 posts waiting for a final pass.' },
		{ title: 'Releases', body: 'Last shipped 2 days ago, v0.4.1.' },
		{ title: 'Billing', body: 'Plan renews on the 1st of next month.' }
	];

	// sortable-list (playground motion-big)
	const SORTABLE_TASKS = [
		{
			id: 'research',
			title: 'Collect references',
			detail: 'Find the right direction',
			icon: FileText,
			color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
		},
		{
			id: 'design',
			title: 'Explore the visual system',
			detail: 'Type, color, and composition',
			icon: Palette,
			color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
		},
		{
			id: 'build',
			title: 'Build the first prototype',
			detail: 'Make the interaction tangible',
			icon: Layers,
			color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
		},
		{
			id: 'ship',
			title: 'Ship something useful',
			detail: 'Polish the details and release',
			icon: Rocket,
			color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
		}
	];
	let pvSortableItems = $state(SORTABLE_TASKS);

	// sortable-stack (same list, renderItem composition)
	type StackItem = { id: string; title: string; detail: string };
	let pvStackItems = $state<StackItem[]>([
		{ id: 'sketch', title: 'Sketch the layout', detail: 'Blocked out in pencil first' },
		{ id: 'wire', title: 'Wire the motion', detail: 'Springs and layout animations' },
		{ id: 'polish', title: 'Polish the details', detail: 'Spacing, type, and timing' },
		{ id: 'ship', title: 'Ship it', detail: 'Publish with the preview checks green' }
	]);

	// table (playground table-toast) — small 5-row demo dataset
	type TablePerson = {
		id: string;
		name: string;
		email: string;
		role: string;
		status: 'active' | 'invited' | 'suspended';
		mrr: number;
	};
	const TABLE_PEOPLE: TablePerson[] = [
		{ id: '1', name: 'Ava Cole', email: 'ava.cole0@beui.dev', role: 'Owner', status: 'active', mrr: 420 },
		{ id: '2', name: 'Leo Frost', email: 'leo.frost1@beui.dev', role: 'Admin', status: 'active', mrr: 310 },
		{ id: '3', name: 'Mia Vale', email: 'mia.vale2@beui.dev', role: 'Member', status: 'invited', mrr: 120 },
		{ id: '4', name: 'Kai Reyes', email: 'kai.reyes3@beui.dev', role: 'Member', status: 'active', mrr: 96 },
		{ id: '5', name: 'Zoe Lund', email: 'zoe.lund4@beui.dev', role: 'Viewer', status: 'suspended', mrr: 12 }
	];
	const TABLE_STATUS_STYLES: Record<TablePerson['status'], string> = {
		active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
		invited: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
		suspended: 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
	};
	let pvTableSelected = $state<string[]>([]);
	const tableColumns = $derived<TableColumn<TablePerson>[]>([
		{ key: 'name', header: 'Name', sortable: true, width: '1.4fr', cell: tableNameCell },
		{ key: 'email', header: 'Email', width: '1.8fr' },
		{ key: 'role', header: 'Role', sortable: true, width: '110px' },
		{ key: 'status', header: 'Status', width: '120px', cell: tableStatusCell },
		{ key: 'mrr', header: 'MRR', sortable: true, align: 'right', width: '100px', cell: tableMrrCell }
	]);

	// text-* (playground text-and-numbers, micro-d)
	const CASCADE_PHRASES = ['Install skills', 'Open settings', 'Ship updates'];
	const MORPH_WORDS = ['Sending', 'Sent', 'Delivered', 'Read'];
	const SCRAMBLE_PHRASES = ['Inspecting the repository', 'Running the checks', 'Preparing the update'];
	const ICON_STATUSES: StatusIconStatus[] = ['idle', 'syncing', 'success', 'warning', 'error'];
	let pvCascadeIdx = $state(0);
	let pvMorphIdx = $state(0);
	let pvScrambleIdx = $state(0);

	// reaction-picker / click-burst (playground micro-d)
	let pvReactionValue = $state<string | null>(null);
	let pvBurstChecked = $state(false);

	// expandable-chip (playground more)
	let pvChipActions = $state(0);

	// sound-kit
	const playPress = useSound(pressSound);
</script>

{#snippet arrowIcon()}
	<ArrowRight class="h-4 w-4" />
{/snippet}
{#snippet plusIcon()}
	<Plus class="size-4" />
{/snippet}
{#snippet bellIcon()}
	<Bell class="size-4" />
{/snippet}
{#snippet peopleIcon()}
	<CircleUserRound class="size-4" />
{/snippet}
{#snippet buildingIcon()}
	<Building2 class="size-4" />
{/snippet}
{#snippet targetIcon()}
	<Target class="size-4" />
{/snippet}
{#snippet todoIcon()}
	<ListTodo class="size-4" />
{/snippet}
{#snippet gridIcon()}
	<LayoutGrid class="size-4" />
{/snippet}
{#snippet searchIcon()}
	<Search class="size-4" />
{/snippet}
{#snippet sparklesIcon()}
	<Sparkles class="size-4" />
{/snippet}
{#snippet inboxIcon()}
	<Inbox class="size-4" />
{/snippet}
{#snippet inboxBadge()}
	4
{/snippet}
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
{#snippet viewerHeader()}
	<ImageViewerCounter />
	<ImageViewerClose />
{/snippet}
{#snippet waveRevealedScreen()}
	<div class="flex flex-col gap-5 p-5">
		<div class="flex flex-col items-center gap-3 pt-2 text-center">
			<span class="grid size-12 place-items-center rounded-full bg-emerald-500 text-white">
				<Check class="size-5" strokeWidth={2.5} aria-hidden="true" />
			</span>
			<div class="space-y-1">
				<p class="text-xs text-muted-foreground">You're now on</p>
				<p class="text-base font-medium text-foreground">Pro plan</p>
			</div>
			<p class="flex items-baseline gap-1">
				<span class="text-3xl font-semibold tracking-tight text-foreground tabular-nums">$12</span>
				<span class="text-sm text-muted-foreground">/ month</span>
			</p>
		</div>
		<dl class="divide-y divide-border rounded-xl border border-border text-sm">
			<div class="flex items-center justify-between gap-3 px-3 py-2.5">
				<dt class="text-muted-foreground">Projects</dt>
				<dd class="font-medium text-foreground tabular-nums">Unlimited</dd>
			</div>
			<div class="flex items-center justify-between gap-3 px-3 py-2.5">
				<dt class="text-muted-foreground">Started</dt>
				<dd class="font-medium text-foreground tabular-nums">Today</dd>
			</div>
			<div class="flex items-center justify-between gap-3 px-3 py-2.5">
				<dt class="text-muted-foreground">Next bill</dt>
				<dd class="font-medium text-foreground tabular-nums">Dec 25</dd>
			</div>
		</dl>
		<button
			type="button"
			onclick={() => (pvWaveUpgraded = false)}
			class="h-10 rounded-full border border-border text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
		>
			Done
		</button>
	</div>
{/snippet}
{#snippet tableNameCell(row: TablePerson)}
	<span class="font-medium">{row.name}</span>
{/snippet}
{#snippet tableStatusCell(row: TablePerson)}
	<span
		class="rounded-full px-2 py-0.5 text-xs font-medium capitalize {TABLE_STATUS_STYLES[row.status]}"
	>
		{row.status}
	</span>
{/snippet}
{#snippet tableMrrCell(row: TablePerson)}
	<span class="tabular-nums">${row.mrr.toLocaleString('en-US')}</span>
{/snippet}
{#snippet stackRow(item: StackItem, index: number)}
	<div class="flex items-center gap-3">
		<span
			class="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums"
		>
			{String(index + 1).padStart(2, '0')}
		</span>
		<div class="min-w-0 flex-1">
			<p class="truncate text-sm font-medium text-foreground">{item.title}</p>
			<p class="mt-0.5 truncate text-xs text-muted-foreground">{item.detail}</p>
		</div>
	</div>
{/snippet}
{#snippet tlGridMedia()}
	<div class="grid size-full grid-cols-3 gap-2 bg-muted/40 p-4">
		{#each Array.from({ length: 6 }) as _cell, i (i)}
			<div
				class="rounded-2xl border border-border bg-background"
				style="opacity: {1 - i * 0.1};"
			></div>
		{/each}
	</div>
{/snippet}
{#snippet tlChartMedia()}
	{@const points = [4, 5, 4, 6, 5, 7, 6, 9, 8, 12, 11, 15]}
	{@const max = Math.max(...points)}
	{@const path = points
		.map((p, i) => {
			const x = (i / (points.length - 1)) * 100;
			const y = 56 - (p / max) * 44;
			return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(' ')}
	<svg
		viewBox="0 0 100 64"
		preserveAspectRatio="none"
		class="size-full text-foreground"
		role="img"
		aria-label="Rising line chart"
	>
		<path d={`${path} L100 64 L0 64 Z`} class="fill-foreground/[0.06]"></path>
		<path
			d={path}
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			vector-effect="non-scaling-stroke"
		></path>
	</svg>
{/snippet}
{#snippet tlKeysMedia()}
	<div class="flex size-full flex-col items-center justify-center gap-3 bg-muted/40">
		<div class="flex gap-1.5">
			{#each ['⌘', 'K'] as key (key)}
				<kbd
					class="flex size-11 items-center justify-center rounded-xl border border-border bg-background font-sans text-lg text-foreground shadow-sm"
				>
					{key}
				</kbd>
			{/each}
		</div>
		<div class="h-2 w-28 rounded-full bg-foreground/10"></div>
	</div>
{/snippet}
{#snippet tlReleaseMedia()}
	<div class="flex size-full items-center justify-center bg-primary text-primary-foreground">
		<span class="text-5xl font-medium tracking-tighter">2.0</span>
	</div>
{/snippet}
{#snippet tlLikes(count: string)}
	<Heart class="size-4" aria-hidden="true" />
	<span>{count}</span>
{/snippet}
{#snippet tlMetaBeta()}
	{@render tlLikes('1,204')}
{/snippet}
{#snippet tlMetaSignups()}
	{@render tlLikes('6,175')}
{/snippet}
{#snippet tlMetaCommand()}
	{@render tlLikes('5,302')}
{/snippet}
{#snippet tlMetaTwo()}
	{@render tlLikes('27,130')}
{/snippet}

{#if slug === 'action-swap' || slug === 'action-swap-blur'}
	<ActionSwapButton
		items={ACTION_SWAP_ITEMS}
		bind:value={pvActionSwap}
		variant="secondary"
		animation="blur"
	/>
{:else if slug === 'action-swap-cascade'}
	<ActionSwapButton
		items={ACTION_SWAP_ITEMS}
		bind:value={pvActionSwap}
		variant="secondary"
		animation="cascade"
	/>
{:else if slug === 'action-swap-roll'}
	<ActionSwapRollButton items={ACTION_SWAP_ITEMS} bind:value={pvActionSwap} variant="secondary" />
{:else if slug === 'animated-sidebar'}
	<div class="w-full max-w-3xl">
		<AnimatedSidebarProvider
			class="h-[560px] min-h-0 overflow-hidden rounded-2xl border border-foreground/[0.08] bg-background"
		>
			<AnimatedSidebar
				ariaLabel="Solace workspace"
				collapsible="icon"
				class="min-h-0"
				panelClass="h-full border-foreground/[0.08]"
			>
				<AnimatedSidebarHeader class="p-3 pb-2">
					<div class="flex min-h-11 items-center gap-3 overflow-hidden px-2">
						<div
							class="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-foreground"
						>
							<Command aria-hidden="true" class="size-4" />
						</div>
						<button
							type="button"
							class="flex min-w-0 flex-1 items-center gap-2 rounded-full text-left outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[state=collapsed]/sidebar:hidden"
						>
							<span class="truncate text-sm font-medium text-foreground">Acme Inc</span>
							<ChevronsUpDown aria-hidden="true" class="size-3.5 shrink-0 text-muted-foreground" />
						</button>
						<AnimatedSidebarClose class="ml-auto text-muted-foreground hover:bg-muted md:hidden">
							<X aria-hidden="true" class="size-4" />
						</AnimatedSidebarClose>
					</div>
				</AnimatedSidebarHeader>
				<AnimatedSidebarContent class="px-2 pt-1">
					<AnimatedSidebarGroup class="pb-2">
						<AnimatedSidebarGroupContent>
							<AnimatedSidebarMenu>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={searchIcon}
										textLabel="Search"
										onSelect={() => (pvSidebarActive = 'Search')}
									>
										Search
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={sparklesIcon}
										textLabel="AI Assistant"
										onSelect={() => (pvSidebarActive = 'AI Assistant')}
									>
										AI Assistant
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={inboxIcon}
										badge={inboxBadge}
										textLabel="Inbox"
										onSelect={() => (pvSidebarActive = 'Inbox')}
									>
										Inbox
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
							</AnimatedSidebarMenu>
						</AnimatedSidebarGroupContent>
					</AnimatedSidebarGroup>
					<AnimatedSidebarGroup class="pt-1">
						<AnimatedSidebarGroupLabel>Workspaces</AnimatedSidebarGroupLabel>
						<AnimatedSidebarGroupContent>
							<AnimatedSidebarMenu>
								{#each sidebarDestinations as destination (destination.label)}
									<AnimatedSidebarMenuItem>
										<AnimatedSidebarMenuButton
											isActive={pvSidebarActive === destination.label ||
												destination.children?.includes(pvSidebarActive) === true}
											ariaExpanded={destination.children
												? pvSidebarOpenSection === destination.label
												: undefined}
											icon={destination.icon}
											textLabel={destination.label}
											onSelect={() => {
												if (!destination.children) {
													pvSidebarActive = destination.label;
													pvSidebarOpenSection = null;
												} else {
													pvSidebarOpenSection =
														pvSidebarOpenSection === destination.label
															? null
															: destination.label;
												}
											}}
										>
											{destination.label}
										</AnimatedSidebarMenuButton>
										{#if destination.children}
											<AnimatedSidebarMenuSub open={pvSidebarOpenSection === destination.label}>
												{#each destination.children as child (child)}
													<AnimatedSidebarMenuSubItem>
														<AnimatedSidebarMenuSubButton
															isActive={pvSidebarActive === child}
															onSelect={() => (pvSidebarActive = child)}
														>
															{child}
														</AnimatedSidebarMenuSubButton>
													</AnimatedSidebarMenuSubItem>
												{/each}
											</AnimatedSidebarMenuSub>
										{/if}
									</AnimatedSidebarMenuItem>
								{/each}
							</AnimatedSidebarMenu>
						</AnimatedSidebarGroupContent>
					</AnimatedSidebarGroup>
				</AnimatedSidebarContent>
				<AnimatedSidebarFooter class="gap-3 border-none p-3">
					<button
						type="button"
						class="flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-full p-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
					>
						<span
							class="grid size-9 shrink-0 place-items-center rounded-full bg-[#d5ff66] text-xs font-medium text-[#172000]"
						>
							AS
						</span>
						<span class="min-w-0 flex-1 group-data-[state=collapsed]/sidebar:hidden">
							<span class="block truncate text-sm font-medium text-foreground">Ava Stone</span>
							<span class="block truncate text-xs text-muted-foreground">ava@solace.app</span>
						</span>
						<ChevronRight
							aria-hidden="true"
							class="size-4 shrink-0 text-muted-foreground group-data-[state=collapsed]/sidebar:hidden"
						/>
					</button>
				</AnimatedSidebarFooter>
				<AnimatedSidebarRail />
			</AnimatedSidebar>
			<AnimatedSidebarInset class="min-h-0 bg-background">
				<header class="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4">
					<AnimatedSidebarTrigger
						class="text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
					>
						<PanelLeft aria-hidden="true" class="size-4" />
					</AnimatedSidebarTrigger>
					<div class="h-5 w-px bg-border"></div>
					<p class="text-sm font-medium text-foreground">{pvSidebarActive}</p>
				</header>
				<div class="flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-5 sm:p-7">
					<div>
						<p class="text-xs font-medium text-muted-foreground">Wednesday, July 29</p>
						<h3
							class="mt-2 max-w-md text-xl font-medium tracking-tight text-foreground sm:text-2xl"
						>
							Good morning, Ava.
						</h3>
						<p class="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
							Your workspace stays in place while the navigation folds down to a focused icon
							rail.
						</p>
					</div>
					<div class="flex items-end justify-between border-t border-border pt-4">
						<div>
							<p class="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
								Active view
							</p>
							<p class="mt-1 text-sm font-medium text-foreground">{pvSidebarActive}</p>
						</div>
						<p class="hidden text-xs text-muted-foreground sm:block">Press ⌘B to toggle</p>
					</div>
				</div>
			</AnimatedSidebarInset>
		</AnimatedSidebarProvider>
	</div>
{:else if slug === 'bounce-sidebar'}
	<BounceSidebar
		items={bounceDestinations}
		bind:value={pvBounceActive}
		ariaLabel="beUI sections"
		class="w-52"
		listClass="w-full"
		itemClass="text-base"
	/>
{:else if slug === 'aspect-ratio'}
	<div class="flex w-full max-w-md flex-col items-center gap-4">
		<AspectRatio ratio={pvAspectRatio} class="w-full overflow-hidden rounded-2xl bg-muted">
			<AspectRatioImage
				src={ASPECT_PHOTO}
				width={1200}
				height={800}
				alt="Lake house at dawn, color graded"
			/>
		</AspectRatio>
		<div class="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Aspect ratio">
			{#each ASPECT_RATIOS as option (option.label)}
				<button
					type="button"
					aria-pressed={pvAspectRatio === option.value}
					onclick={() => (pvAspectRatio = option.value)}
					class="rounded-full px-3 py-1 text-xs font-medium {pvAspectRatio === option.value
						? 'bg-primary text-primary-foreground'
						: 'bg-muted text-muted-foreground hover:text-foreground'}"
				>
					{option.label}
				</button>
			{/each}
		</div>
	</div>
{:else if slug === 'animated-toast-stack'}
	<div class="flex flex-col items-center gap-5">
		<AnimatedToastStack
			toasts={toastStack.toasts}
			onDismiss={toastStack.dismissToast}
			onPause={toastStack.pause}
			onResume={toastStack.resume}
			placement="static"
			maxVisible={4}
		/>
		<button
			type="button"
			onclick={() =>
				toastStack.showToast({
					status: 'success',
					title: 'Component published',
					description: 'Registry endpoint and raw source are available.'
				})}
			class={pillButtonClass}
		>
			Show toast
		</button>
	</div>
{:else if slug === 'arc-picker'}
	<div class="flex w-full max-w-xl flex-col items-center gap-3">
		<div class="flex min-h-[340px] items-center">
			<ArcPicker
				options={ARC_OPTIONS}
				bind:value={pvArcValue}
				aria-label="Time of day"
				radius={260}
				visibleCount={7}
				itemHeight={48}
			/>
		</div>
		<p class="text-xs text-muted-foreground">
			Drag vertically, scroll or use the arrow keys. Selected: {pvArcValue}
		</p>
	</div>
{:else if slug === 'bookshelf'}
	<div class="w-full max-w-xl">
		<Bookshelf books={BOOKS} defaultValue="middlemarch" class="w-full" />
		<p class="mt-3 text-center text-xs text-muted-foreground">
			Click a book to pull it out. Arrow keys browse the shelf.
		</p>
	</div>
{:else if slug === 'crash-balloon'}
	<div class="w-full max-w-md">
		<CrashBalloon onCashOut={() => {}} />
	</div>
{:else if slug === 'crash-tower'}
	<div class="w-full max-w-md">
		<CrashTower onCashOut={() => {}} />
	</div>
{:else if slug === 'dock'}
	<div class="flex flex-col items-center gap-3">
		<Dock>
			<DockItem aria-label="Home" active={pvDockActive === 'home'} onclick={() => (pvDockActive = 'home')}>
				<Home class="h-5 w-5" />
			</DockItem>
			<DockItem aria-label="Mail" active={pvDockActive === 'mail'} onclick={() => (pvDockActive = 'mail')}>
				<Mail class="h-5 w-5" />
			</DockItem>
			<DockItem
				aria-label="Calendar"
				active={pvDockActive === 'calendar'}
				onclick={() => (pvDockActive = 'calendar')}
			>
				<Calendar class="h-5 w-5" />
			</DockItem>
			<DockItem
				aria-label="Music"
				active={pvDockActive === 'music'}
				onclick={() => (pvDockActive = 'music')}
			>
				<Music class="h-5 w-5" />
			</DockItem>
			<DockItem
				aria-label="Discover"
				active={pvDockActive === 'discover'}
				onclick={() => (pvDockActive = 'discover')}
			>
				<Compass class="h-5 w-5" />
			</DockItem>
			<DockSeparator />
			<DockItem
				aria-label="Settings"
				active={pvDockActive === 'settings'}
				onclick={() => (pvDockActive = 'settings')}
			>
				<Settings class="h-5 w-5" />
			</DockItem>
		</Dock>
		<p class="text-xs text-muted-foreground">Active: {pvDockActive} — hover to magnify nearby items</p>
	</div>
{:else if slug === 'expanding-arrow-button'}
	<ExpandingArrowButton>Book a demo</ExpandingArrowButton>
{:else if slug === 'file-tree'}
	<div class="w-full max-w-xs">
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
{:else if slug === 'hold-action-button'}
	<div class="flex flex-col items-center gap-3">
		<HoldActionButton onHoldComplete={confirmHold}>Hold to confirm</HoldActionButton>
		<p class="h-4 text-xs text-muted-foreground" aria-live="polite">
			{pvHoldConfirmed ? 'Action confirmed' : 'Press and hold until the fill completes'}
		</p>
	</div>
{:else if slug === 'slide-action-button'}
	<div class="flex flex-col items-center gap-3">
		<SlideActionButton completeLabel="Ready" onComplete={completeSlide}>
			Slide to continue
		</SlideActionButton>
		<p class="h-4 text-xs text-muted-foreground" aria-live="polite">
			{pvSlideDone ? 'Action completed' : 'Drag the arrow to the end'}
		</p>
	</div>
{:else if slug === 'image-viewer'}
	<div class="w-full max-w-xl">
		<ImageViewer images={LIGHTBOX_IMAGES} label="Collected photographs" />
	</div>
{:else if slug === 'morphing-lightbox'}
	<div class="w-full max-w-xl">
		<MorphingLightbox images={LIGHTBOX_IMAGES} label="Collected photographs">
			<ImageViewerGallery class="grid-cols-3 gap-2 sm:gap-3">
				{#each LIGHTBOX_IMAGES as image (image.id)}
					<ImageViewerThumbnail imageId={image.id} />
				{/each}
			</ImageViewerGallery>
			<ImageViewerContent header={viewerHeader}>
				<ImageViewerPrevious />
				<ImageViewerCaption />
				<ImageViewerNext />
			</ImageViewerContent>
		</MorphingLightbox>
		<p class="mt-4 text-center text-xs text-muted-foreground">
			Open a photograph. Swipe or use the arrows to explore.
		</p>
	</div>
{:else if slug === 'magnetic'}
	<Magnetic strength={0.35}>
		<Button variant="primary" size="md">Hover me</Button>
	</Magnetic>
{:else if slug === 'metallic-button'}
	<MetallicButton>
		Continue {@render arrowIcon()}
	</MetallicButton>
{:else if slug === 'magnetic-button'}
	<MagneticButton variant="primary" size="md" strength={0.35}>
		Hover me {@render arrowIcon()}
	</MagneticButton>
{:else if slug === 'stateful-button'}
	<StatefulButton
		state={pvStatefulState}
		variant="primary"
		size="md"
		sound
		onclick={runStateful}
		loadingText="Saving"
		successText="Saved"
		icon={arrowIcon}
	>
		Save changes
	</StatefulButton>
{:else if slug === 'preview-rail'}
	<div class="w-full max-w-xl">
		<PreviewRail items={PREVIEW_RAIL_ITEMS} defaultActiveId="docs" class="h-[260px] w-full" />
	</div>
{:else if slug === 'qr-code'}
	<div class="flex flex-col items-center gap-4">
		<AnimatedQrCode value="https://beui.dev" shown={pvQrShown} variant="swarm" />
		<button
			type="button"
			aria-pressed={pvQrShown}
			onclick={() => (pvQrShown = !pvQrShown)}
			class="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
		>
			<QrCodeIcon class="size-4" aria-hidden="true" />
			{pvQrShown ? 'Hide code' : 'Show code'}
		</button>
	</div>
{:else if slug === 'wave-reveal'}
	<WaveReveal
		revealed={pvWaveUpgraded}
		revealedContent={waveRevealedScreen}
		class="w-full max-w-[19rem] rounded-2xl border border-border bg-card"
	>
		<div class="flex flex-col gap-5 p-5">
			<div class="flex flex-col items-center gap-3 pt-2 text-center">
				<span class="grid size-12 place-items-center rounded-full bg-muted text-foreground">
					<Crown class="size-5" aria-hidden="true" />
				</span>
				<div class="space-y-1">
					<p class="text-xs text-muted-foreground">Upgrade to</p>
					<p class="text-base font-medium text-foreground">Pro plan</p>
				</div>
				<p class="flex items-baseline gap-1">
					<span class="text-3xl font-semibold tracking-tight text-foreground tabular-nums">$12</span>
					<span class="text-sm text-muted-foreground">/ month</span>
				</p>
			</div>
			<dl class="divide-y divide-border rounded-xl border border-border text-sm">
				<div class="flex items-center justify-between gap-3 px-3 py-2.5">
					<dt class="text-muted-foreground">Projects</dt>
					<dd class="font-medium text-foreground tabular-nums">Unlimited</dd>
				</div>
				<div class="flex items-center justify-between gap-3 px-3 py-2.5">
					<dt class="text-muted-foreground">Billing</dt>
					<dd class="font-medium text-foreground tabular-nums">Monthly</dd>
				</div>
				<div class="flex items-center justify-between gap-3 px-3 py-2.5">
					<dt class="text-muted-foreground">Card</dt>
					<dd class="font-medium text-foreground tabular-nums">Visa ·· 4242</dd>
				</div>
			</dl>
			<button
				type="button"
				onclick={() => (pvWaveUpgraded = true)}
				class="h-10 rounded-full bg-primary text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
			>
				Upgrade
			</button>
		</div>
	</WaveReveal>
{:else if slug === 'shader-background'}
	<div class="h-40 w-full max-w-md overflow-hidden rounded-2xl">
		<ShaderBackground variant="mesh-gradient" />
	</div>
{:else if slug === 'shared-layout-bg'}
	<SharedLayoutBg class="w-full max-w-lg">
		{#each SHARED_ITEMS as item (item.title)}
			<SharedLayoutBgItem id={item.title}>
				<button type="button" class="group flex w-full flex-col gap-1 px-2 py-3 text-left">
					<span class="flex w-full items-center justify-between gap-3">
						<span class="text-sm font-medium text-foreground">{item.title}</span>
						<ArrowUpRight
							class="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
						/>
					</span>
					<p class="text-sm text-muted-foreground">{item.body}</p>
				</button>
			</SharedLayoutBgItem>
		{/each}
	</SharedLayoutBg>
{:else if slug === 'smooth-scroll'}
	<SmoothScroll
		root={false}
		class="h-64 w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-5"
	>
		<div class="space-y-5">
			<div>
				<h3 class="font-medium text-foreground">Scroll this panel</h3>
				<p class="mt-1 text-sm leading-6 text-muted-foreground">
					This contained area is driven by SmoothScroll with root set to false, so the page
					itself stays put while the wheel glides here with lenis easing.
				</p>
			</div>
			<div>
				<h3 class="font-medium text-foreground">Momentum, contained</h3>
				<p class="mt-1 text-sm leading-6 text-muted-foreground">
					Scroll to the bottom and back to the top. The smoothing applies to this surface only,
					which makes it a good fit for preview panes, code blocks, and side panels.
				</p>
			</div>
			<div>
				<h3 class="font-medium text-foreground">Back at the top</h3>
				<p class="mt-1 text-sm leading-6 text-muted-foreground">
					Keep scrolling — the last paragraph sits at the end of the scrollable content, and
					the panel returns smoothly to the first heading above.
				</p>
			</div>
		</div>
	</SmoothScroll>
{:else if slug === 'scroll-progress'}
	<div class="flex w-full max-w-md flex-col items-center gap-6">
		<div class="relative h-2 w-full overflow-hidden rounded-full bg-muted">
			<ScrollProgress fixed={false} height={8} />
		</div>
		<ScrollProgress variant="circle" size={64} thickness={4} />
		<p class="text-center text-xs text-muted-foreground">
			Scroll the page to fill the bar and the ring.
		</p>
	</div>
{:else if slug === 'scroll-reveal'}
	<div class="w-full max-w-md">
		<ScrollReveal>
			<div class="rounded-2xl border border-border bg-card p-5">
				<p class="font-medium text-foreground">Revealed on scroll</p>
				<p class="text-sm text-muted-foreground">
					This card slid in when it entered the viewport.
				</p>
			</div>
		</ScrollReveal>
	</div>
{:else if slug === 'scroll-to'}
	<ScrollTo
		to={0}
		class="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
	>
		Back to top
	</ScrollTo>
{:else if slug === 'parallax'}
	<div class="flex w-full max-w-md justify-center overflow-hidden py-6">
		<Parallax speed={0.25} class="w-full max-w-md">
			<div class="rounded-2xl bg-primary p-6 text-primary-foreground">
				<p class="font-medium">Parallax foreground</p>
				<p class="text-sm opacity-80">Drifts slower than the page around it.</p>
			</div>
		</Parallax>
	</div>
{:else if slug === 'sortable-list'}
	<div class="w-full max-w-md">
		<SortableList
			bind:items={pvSortableItems}
			label="Studio priorities"
			getItemLabel={(item) => item.title}
		>
			{#snippet children(listItems)}
				<SortableListGroup>
					{#each listItems as item, index (item.id)}
						{@const Icon = item.icon}
						<SortableListItem id={item.id}>
							<SortableListHandle />
							<SortableListItemContent>
								<div class="flex items-center gap-3">
									<span
										class="flex size-10 shrink-0 items-center justify-center rounded-full {item.color}"
									>
										<Icon size={18} aria-hidden="true" />
									</span>
									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium text-foreground">{item.title}</p>
										<p class="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
									</div>
									<span class="text-[11px] text-muted-foreground tabular-nums">
										{String(index + 1).padStart(2, '0')}
									</span>
									<Circle size={14} class="text-border" aria-hidden="true" />
								</div>
							</SortableListItemContent>
						</SortableListItem>
					{/each}
				</SortableListGroup>
				<SortableListUndo />
			{/snippet}
		</SortableList>
	</div>
{:else if slug === 'sortable-stack'}
	<div class="w-full max-w-md">
		<SortableStack
			bind:items={pvStackItems}
			label="Release checklist"
			getItemLabel={(item) => item.title}
			renderItem={stackRow}
		/>
	</div>
{:else if slug === 'table'}
	<div class="w-full max-w-xl">
		<Table
			data={TABLE_PEOPLE}
			columns={tableColumns}
			getRowId={(row) => row.id}
			selectable
			bind:selectedRowIds={pvTableSelected}
			defaultSort={{ key: 'mrr', direction: 'desc' }}
			resizable
			rowHeight={48}
			height={300}
			class="rounded-2xl"
		/>
	</div>
{:else if slug === 'text-cascade'}
	<div class="flex flex-col items-center gap-4 text-center">
		<p class="text-lg font-medium text-foreground">
			<TextCascade text={CASCADE_PHRASES[pvCascadeIdx]!} />
		</p>
		<button
			type="button"
			onclick={() => (pvCascadeIdx = (pvCascadeIdx + 1) % CASCADE_PHRASES.length)}
			class={pillButtonClass}
		>
			Next phrase
		</button>
	</div>
{:else if slug === 'text-morph'}
	<div class="flex flex-col items-center gap-4 text-center">
		<p class="text-3xl font-semibold tracking-tight text-foreground">
			<TextMorph text={MORPH_WORDS[pvMorphIdx]!} />
		</p>
		<button
			type="button"
			onclick={() => (pvMorphIdx = (pvMorphIdx + 1) % MORPH_WORDS.length)}
			class={pillButtonClass}
		>
			Next word
		</button>
	</div>
{:else if slug === 'text-scramble'}
	<div class="flex flex-col items-center gap-4 text-center">
		<TextScramble text={SCRAMBLE_PHRASES[pvScrambleIdx]!} class="font-mono text-xl font-medium" />
		<button
			type="button"
			onclick={() => (pvScrambleIdx = (pvScrambleIdx + 1) % SCRAMBLE_PHRASES.length)}
			class={pillButtonClass}
		>
			Next phrase
		</button>
	</div>
{:else if slug === 'text-shimmer'}
	<div class="flex flex-col items-center gap-3 text-center">
		<TextShimmer class="text-3xl font-semibold">Loading projects…</TextShimmer>
		<TextShimmer duration={1.5} class="text-sm">Faster shimmer</TextShimmer>
	</div>
{:else if slug === 'chromatic-text-reveal'}
	<div class="flex w-full justify-center text-center">
		<ChromaticTextReveal
			prefix="Motion that feels"
			words={['natural.', 'intentional.', 'alive.']}
			startOnView={false}
			class="text-2xl font-medium tracking-[-0.04em]"
		/>
	</div>
{:else if slug === 'status-icon'}
	<div class="flex flex-col items-center gap-6">
		<div class="flex items-center gap-6">
			{#each ICON_STATUSES as status (status)}
				<span class="flex flex-col items-center gap-1.5">
					<StatusIcon status={status} size={28} />
					<span class="text-[11px] text-muted-foreground">{status}</span>
				</span>
			{/each}
		</div>
	</div>
{:else if slug === 'reaction-picker'}
	<div class="flex flex-col items-center gap-4">
		<div class="pt-10">
			<ReactionPicker bind:value={pvReactionValue} count={42} sound />
		</div>
		<p class="text-xs text-muted-foreground">
			{pvReactionValue ? `Reacted: ${pvReactionValue}` : 'Hover and pick a reaction'}
		</p>
	</div>
{:else if slug === 'confetti'}
	<button
		type="button"
		onclick={(event) => void confetti({ origin: event.currentTarget, count: 110, power: 1.2 })}
		class="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
	>
		Celebrate
	</button>
{:else if slug === 'click-burst'}
	<ClickBurst>
		<button
			type="button"
			aria-pressed={pvBurstChecked}
			onclick={() => (pvBurstChecked = !pvBurstChecked)}
			class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
		>
			{pvBurstChecked ? 'Done ✓' : 'Mark done'}
		</button>
	</ClickBurst>
{:else if slug === 'timeline'}
	<div class="w-full max-w-2xl">
		<Timeline
			events={[
				{
					id: 'beta',
					date: '2025-06-12',
					title: 'Private beta opens',
					media: tlGridMedia,
					meta: tlMetaBeta
				},
				{
					id: 'signups',
					date: '2025-11-20',
					title: 'Weekly signups double',
					media: tlChartMedia,
					meta: tlMetaSignups
				},
				{
					id: 'command',
					date: '2026-03-17',
					title: 'The command menu',
					media: tlKeysMedia,
					meta: tlMetaCommand
				},
				{
					id: 'two',
					date: '2026-08-05',
					title: 'Lumen 2.0',
					media: tlReleaseMedia,
					meta: tlMetaTwo
				}
			]}
			defaultValue="signups"
			height={440}
			aria-label="Lumen release history"
		/>
	</div>
{:else if slug === 'expandable-button'}
	<ExpandableButton icon={plusIcon} label="New item" aria-label="New item" />
{:else if slug === 'expandable-chip'}
	<div class="flex flex-col items-center gap-3">
		<ExpandableChip
			label="Notify"
			actionIcon={bellIcon}
			actionLabel="Enable notifications"
			onAction={() => pvChipActions++}
		/>
		<p class="text-xs text-muted-foreground" aria-live="polite">
			Chip actions run: {pvChipActions}
		</p>
	</div>
{/if}
