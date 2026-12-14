<script lang="ts">
	import { ArrowLeft, ArrowRight, ArrowUpRight, Bot, Check, ChevronRight, Copy, Search, X } from 'lucide-svelte';
	import { untrack, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import directoryEntries from '$lib/component-directory.json';
	import AnimatedBadge from '$lib/components/motion/animated-badge.svelte';
	import AnimatedNumber from '$lib/components/motion/animated-number.svelte';
	import AvatarGroup from '$lib/components/motion/avatar-group.svelte';
	import BeforeAfterSlider from '$lib/components/motion/before-after-slider.svelte';
	import BouncyAccordion from '$lib/components/motion/bouncy-accordion.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import Checkbox from '$lib/components/motion/checkbox.svelte';
	import Collapsible from '$lib/components/motion/collapsible.svelte';
	import CollapsibleContent from '$lib/components/motion/collapsible-content.svelte';
	import CollapsibleIndicator from '$lib/components/motion/collapsible-indicator.svelte';
	import CollapsibleTrigger from '$lib/components/motion/collapsible-trigger.svelte';
	import ColorSelector from '$lib/components/motion/color-selector.svelte';
	import ColorSelectorItem from '$lib/components/motion/color-selector-item.svelte';
	import ColorSelectorList from '$lib/components/motion/color-selector-list.svelte';
	import DigitSwap from '$lib/components/motion/digit-swap.svelte';
	import FluidSlider from '$lib/components/motion/range-slider-fluid.svelte';
	import InlineSlider from '$lib/components/motion/range-slider-inline.svelte';
	import Input from '$lib/components/motion/input.svelte';
	import LikeButton from '$lib/components/motion/like-button.svelte';
	import Loader from '$lib/components/motion/loader.svelte';
	import Marquee from '$lib/components/motion/marquee.svelte';
	import NumberTicker from '$lib/components/motion/number-ticker.svelte';
	import OTPInput from '$lib/components/motion/otp-input.svelte';
	import Pagination from '$lib/components/motion/pagination.svelte';
	import RadioGroup from '$lib/components/motion/radio-group.svelte';
	import RadioGroupItem from '$lib/components/motion/radio-group-item.svelte';
	import RangeSlider from '$lib/components/motion/range-slider.svelte';
	import BubbleSlider from '$lib/components/motion/range-slider-bubble.svelte';
	import RulerSlider from '$lib/components/motion/range-slider-ruler.svelte';
	import RangeSliderWave from '$lib/components/motion/range-slider-wave.svelte';
	import Select from '$lib/components/motion/select.svelte';
	import SelectContent from '$lib/components/motion/select-content.svelte';
	import SelectItem from '$lib/components/motion/select-item.svelte';
	import SelectTrigger from '$lib/components/motion/select-trigger.svelte';
	import SelectValue from '$lib/components/motion/select-value.svelte';
	import Sparkline from '$lib/components/charts/sparkline.svelte';
	import StarRating from '$lib/components/motion/star-rating.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import Tabs from '$lib/components/motion/tabs.svelte';
	import TabsList from '$lib/components/motion/tabs-list.svelte';
	import TabsTrigger from '$lib/components/motion/tabs-trigger.svelte';
	import TextReveal from '$lib/components/motion/text-reveal.svelte';
	import ThemeToggle from '$lib/components/motion/theme-toggle.svelte';
	import TiltCard from '$lib/components/motion/tilt-card.svelte';
	import Tooltip from '$lib/components/motion/tooltip/tooltip.svelte';
	import WheelPicker from '$lib/components/motion/wheel-picker.svelte';
	import AdaptiveStepper from '$lib/components/motion/adaptive-stepper.svelte';
	import AdaptiveStepperDecrement from '$lib/components/motion/adaptive-stepper-decrement.svelte';
	import AdaptiveStepperIncrement from '$lib/components/motion/adaptive-stepper-increment.svelte';
	import AdaptiveStepperValue from '$lib/components/motion/adaptive-stepper-value.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';
	import PreviewsCharts from './previews/previews-charts.svelte';
	import PreviewsAgents from './previews/previews-agents.svelte';
	import PreviewsOverlay from './previews/previews-overlay.svelte';
	import PreviewsBlocksA from './previews/previews-blocks-a.svelte';
	import PreviewsBlocksB from './previews/previews-blocks-b.svelte';
	import PreviewsMotion from './previews/previews-motion.svelte';
	import PreviewsSounds from './previews/previews-sounds.svelte';
	import BookmarkButton from '$lib/components/motion/bookmark-button.svelte';
	import UpvoteButton from '$lib/components/motion/upvote-button.svelte';
	import CopyButton from '$lib/components/motion/copy-button.svelte';
	import FollowButton from '$lib/components/motion/follow-button.svelte';
	import AddToCart from '$lib/components/motion/add-to-cart.svelte';
	import DeleteButton from '$lib/components/motion/delete-button.svelte';
	import DownloadButton from '$lib/components/motion/download-button.svelte';
	import SendButton from '$lib/components/motion/send-button.svelte';
	import RefreshButton from '$lib/components/motion/refresh-button.svelte';
	import ShareButton from '$lib/components/motion/share-button.svelte';
	import MuteToggle from '$lib/components/motion/mute-toggle.svelte';
	import LockToggle from '$lib/components/motion/lock-toggle.svelte';
	import PinButton from '$lib/components/motion/pin-button.svelte';
	import ClapButton from '$lib/components/motion/clap-button.svelte';
	import TaskCheck from '$lib/components/motion/task-check.svelte';
	import PasswordReveal from '$lib/components/motion/password-reveal.svelte';
	import ResendButton from '$lib/components/motion/resend-button.svelte';
	import BackToTop from '$lib/components/motion/back-to-top.svelte';
	import MessageStatus from '$lib/components/motion/message-status.svelte';
	import PollVote from '$lib/components/motion/poll-vote.svelte';
	import NotificationBell from '$lib/components/motion/notification-bell.svelte';
	import LineChart from '$lib/components/charts/line-chart.svelte';
	import BarChart from '$lib/components/charts/bar-chart.svelte';
	import DonutChart from '$lib/components/charts/donut-chart.svelte';
	import DonutChartPlot from '$lib/components/charts/donut-chart/plot.svelte';
	import DonutChartCenter from '$lib/components/charts/donut-chart/center.svelte';
	import DonutChartLegend from '$lib/components/charts/donut-chart/legend.svelte';
	import StatusBar from '$lib/components/charts/status-bar.svelte';
	import StatusBarPlot from '$lib/components/charts/status-bar/plot.svelte';
	import StatusBarTooltip from '$lib/components/charts/status-bar/tooltip.svelte';
	import { STATUS_BAR_STATUSES } from '$lib/components/charts/status-bar/context.svelte';
	import AgentActionButton from '$lib/components/agents/agent-action-button.svelte';
	import MessageBubble from '$lib/components/agents/message-bubble.svelte';
	import MessageBubbleContent from '$lib/components/agents/message-bubble-content.svelte';
	import PromptInput from '$lib/components/agents/prompt-input.svelte';
	import TodoList from '$lib/components/agents/todo-list.svelte';
	import Citations from '$lib/components/agents/citations.svelte';
	import StreamingResponse from '$lib/components/agents/streaming-response.svelte';
	import CodeBlock from '$lib/components/agents/code-block.svelte';
	import ToolResult from '$lib/components/agents/tool-result.svelte';
	import ToolResultOutput from '$lib/components/agents/tool-result-output.svelte';
	import DropdownMenu from '$lib/components/motion/dropdown-menu.svelte';
	import DropdownMenuTrigger from '$lib/components/motion/dropdown-menu-trigger.svelte';
	import DropdownMenuContent from '$lib/components/motion/dropdown-menu-content.svelte';
	import DropdownMenuItem from '$lib/components/motion/dropdown-menu-item.svelte';
	import DropdownMenuLabel from '$lib/components/motion/dropdown-menu-label.svelte';
	import DropdownMenuShortcut from '$lib/components/motion/dropdown-menu-shortcut.svelte';
	import Drawer from '$lib/components/motion/drawer.svelte';
	import BottomSheet from '$lib/components/motion/bottom-sheet.svelte';
	import Crash from '$lib/components/motion/crash.svelte';
	import Mines from '$lib/components/motion/mines.svelte';
	import Plinko from '$lib/components/motion/plinko.svelte';
	import SlideGame from '$lib/components/motion/slide-game.svelte';
	import Card from '$lib/components/motion/card.svelte';
	import CardHeader from '$lib/components/motion/card-header.svelte';
	import CardTitle from '$lib/components/motion/card-title.svelte';
	import CardDescription from '$lib/components/motion/card-description.svelte';
	import CardContent from '$lib/components/motion/card-content.svelte';
	import CardFooter from '$lib/components/motion/card-footer.svelte';
	import Alert from '$lib/components/motion/alert.svelte';
	import AlertIcon from '$lib/components/motion/alert-icon.svelte';
	import AlertContent from '$lib/components/motion/alert-content.svelte';
	import AlertTitle from '$lib/components/motion/alert-title.svelte';
	import AlertDescription from '$lib/components/motion/alert-description.svelte';
	import AlertClose from '$lib/components/motion/alert-close.svelte';
	import { ArrowRight as PvArrowRight, Copy as PvCopy, ThumbsUp } from 'lucide-svelte';
	import { cn } from '$lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const entry = $derived(data.entry);
	const categoryLabel = $derived(
		{
			components: 'Components',
			blocks: 'Blocks',
			charts: 'Charts',
			casino: 'Casino',
			micro: 'Micro-interactions',
			agents: 'AI agents',
			sounds: 'Sounds'
		}[entry.collection] ?? entry.collection
	);
	const githubUrl = $derived(
		`https://github.com/maulanashalihin/beui-svelte/${entry.srcIsDir ? 'tree' : 'blob'}/main/src/${entry.src}`
	);

	// Sidebar navigation: every component grouped by collection, so readers
	// can hop straight to another component without returning to /directory.
	type NavEntry = { slug: string; collection: string; title: string };
	const NAV_COLLECTIONS: Array<{ id: string; label: string }> = [
		{ id: 'components', label: 'Components' },
		{ id: 'blocks', label: 'Blocks' },
		{ id: 'charts', label: 'Charts' },
		{ id: 'casino', label: 'Casino' },
		{ id: 'micro', label: 'Micro-interactions' },
		{ id: 'agents', label: 'AI agents' },
		{ id: 'sounds', label: 'Sounds' }
	];
	const navEntries = directoryEntries as NavEntry[];
	let navQuery = $state('');
	let navOpenMobile = $state(false);
	let navSearchEl = $state<HTMLInputElement | null>(null);
	let navScrollEl = $state<HTMLElement | null>(null);
	let openCollections = $state<ReadonlySet<string>>(untrack(() => new Set([entry.collection])));

	const searching = $derived(navQuery.trim().length > 0);
	const navGroups = $derived.by(() => {
		const q = navQuery.trim().toLowerCase().replace(/[-_]+/g, ' ');
		return NAV_COLLECTIONS.map((col) => {
			const items = navEntries.filter((e) => {
				if (e.collection !== col.id) return false;
				if (!q) return true;
				const haystack = `${e.slug} ${e.title} ${col.label}`.toLowerCase().replace(/[-_]+/g, ' ');
				return q.split(/\s+/).every((word) => haystack.includes(word));
			});
			return { ...col, items, open: searching || openCollections.has(col.id) };
		}).filter((g) => g.items.length > 0);
	});
	const navFirstMatch = $derived(navGroups[0]?.items[0] ?? null);

	function toggleCollection(id: string) {
		if (searching) return;
		const next = new Set(openCollections);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		openCollections = next;
	}

	// Keep the current collection expanded and the active link scrolled into
	// view inside the sidebar — without scrolling the page itself.
	$effect(() => {
		void entry.slug;
		navQuery = '';
		if (!openCollections.has(entry.collection)) {
			openCollections = new Set([...openCollections, entry.collection]);
		}
		requestAnimationFrame(() => {
			const link = navScrollEl?.querySelector<HTMLElement>(`[data-nav-slug="${entry.slug}"]`);
			if (!link || !navScrollEl) return;
			const c = navScrollEl.getBoundingClientRect();
			const r = link.getBoundingClientRect();
			navScrollEl.scrollTop += r.top - c.top - c.height / 2 + r.height / 2;
		});
	});

	function onNavKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (
			event.key === '/' &&
			target !== navSearchEl &&
			target?.tagName !== 'INPUT' &&
			target?.tagName !== 'TEXTAREA' &&
			!target?.isContentEditable
		) {
			event.preventDefault();
			navOpenMobile = true;
			void tick().then(() => navSearchEl?.focus());
		}
	}
	function submitNavSearch() {
		if (navFirstMatch) void goto(`/components/${navFirstMatch.slug}`);
	}

	let activeFile = $state(0);
	$effect(() => {
		void entry.slug;
		activeFile = 0;
	});
	const currentFile = $derived(data.files[activeFile] ?? data.files[0]);

	let copied = $state(false);
	async function copySource() {
		if (!currentFile) return;
		try {
			await navigator.clipboard.writeText(currentFile.content);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}

	// Agent-first install: a ready-made prompt the reader pastes into their
	// coding agent (Claude Code, Cursor, …), which fetches every file itself.
	const RAW_SRC = 'https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/src';
	const installPrompt = $derived.by(() => {
		const fileLines = data.files
			.map((f) => `  - src/${f.path}\n    fetch: ${RAW_SRC}/${f.path}`)
			.join('\n');
		const sharedLines =
			data.shared.length > 0
				? data.shared.map((p) => `  - src/${p}\n    fetch: ${RAW_SRC}/${p}`).join('\n')
				: '  - none';
		const libs = data.libraries.length > 0 ? data.libraries.join(' ') : 'none';
		return [
			`Install the beUI Svelte "${entry.title}" component into this project.`,
			``,
			`Do it yourself: fetch each file from the raw URLs below — do not ask me to paste code.`,
			``,
			`Project assumptions: Svelte 5 + TypeScript + Tailwind CSS v4. If mine differs, adapt minimally and tell me what you changed.`,
			``,
			`Steps:`,
			`1. Theme (once): if my global CSS has no beUI tokens yet, fetch ${RAW_SRC}/lib/theme.css and merge its :root / .dark tokens into my globals CSS, after the Tailwind import. Keep my existing styles.`,
			`2. Copy these component files to the same relative paths (create folders as needed):`,
			fileLines,
			`3. Shared files it imports — copy the ones I don't have yet:`,
			sharedLines,
			`4. Install npm dependencies: ${libs}`,
			`5. Show me a minimal usage example with this component in my project.`,
			`6. Run svelte-check / typecheck and the build. Fix any install-caused errors (missing imports, Tailwind version gaps) and report what you changed.`,
			``,
			`Keep the component's behavior and styling intact — read its source before adapting anything.`
		].join('\n');
	});
	let promptCopied = $state(false);
	async function copyInstallPrompt() {
		try {
			await navigator.clipboard.writeText(installPrompt);
			promptCopied = true;
			setTimeout(() => (promptCopied = false), 2000);
		} catch {
			promptCopied = false;
		}
	}

	// Inline preview state (each component page renders one live preview).
	let pvLiked = $state(false);
	let pvStars = $state(3);
	let pvSwitch = $state(true);
	let pvCheck = $state(true);
	let pvRadio = $state('pro');
	let pvSelect = $state<string | undefined>('jp');
	let pvInput = $state('');
	let pvSlider = $state(65);
	let pvFluid = $state(42);
	let pvWave = $state(55);
	let pvBubble = $state(35);
	let pvRuler = $state(72);
	let pvInline = $state(40);
	let pvMonth = $state('June');
	let pvOtp = $state('');
	let pvColor = $state('#6e56cf');
	let pvQty = $state(2);
	let pvPage = $state(3);
	let pvDark = $state(false);
	let pvNumber = $state(48273);
	const PV_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
	const PV_SPARK = [3, 5, 4, 6, 5, 8, 7, 9, 8, 10, 9, 12, 11, 13, 12, 14];
	const PV_SWATCHES = [
		{ value: '#e5484d', label: 'Red' },
		{ value: '#30a46c', label: 'Green' },
		{ value: '#0090ff', label: 'Blue' },
		{ value: '#6e56cf', label: 'Violet' },
		{ value: '#d6409f', label: 'Pink' }
	];
	const PV_MEMBERS = [
		{ id: 'maya', name: 'Maya Chen' },
		{ id: 'leo', name: 'Leo Hart' },
		{ id: 'ines', name: 'Ines Duarte' },
		{ id: 'sam', name: 'Sam Okafor' },
		{ id: 'noah', name: 'Noah Berg' },
		{ id: 'aria', name: 'Aria Patel' }
	];
	const PV_FAQ = [
		{ id: 'shipping', title: 'Shipping', description: 'Orders ship within 24 hours, tracked door to door.' },
		{ id: 'returns', title: 'Returns', description: 'Free returns within 30 days, no questions asked.' },
		{ id: 'support', title: 'Support', description: 'Real humans, seven days a week, in under five minutes.' }
	];

	// Preview coverage: slugs with a hand-written inline preview above, plus
	// part -> parent mapping so compound parts show their parent's preview
	// instead of an empty placeholder.
	const PREVIEW_SLUGS = new Set([
		'button-base', 'button', 'switch', 'checkbox', 'radio-group', 'radio', 'input', 'select',
		'tabs', 'tooltip', 'sparkline', 'range-slider', 'range-slider-fluid', 'range-slider-wave',
		'range-slider-bubble', 'range-slider-ruler', 'range-slider-inline', 'wheel-picker',
		'otp-input', 'like-button', 'star-rating', 'color-selector', 'loader', 'animated-badge',
		'animated-number', 'number-ticker', 'digit-swap', 'before-after-slider', 'adaptive-stepper',
		'pagination', 'theme-toggle', 'collapsible', 'bouncy-accordion', 'avatar-group', 'marquee',
		'tilt-card', 'text-reveal',
		// micro-interactions
		'bookmark-button', 'upvote-button', 'copy-button', 'follow-button', 'add-to-cart',
		'delete-button', 'download-button', 'send-button', 'refresh-button', 'share-button',
		'mute-toggle', 'lock-toggle', 'pin-button', 'clap-button', 'task-check', 'password-reveal',
		'resend-button', 'back-to-top', 'message-status', 'poll-vote', 'notification-bell',
		// charts
		'line-chart', 'bar-chart', 'donut-chart', 'status-bar',
		// agents
		'agent-action-button', 'message-bubble', 'prompt-input', 'todo-list', 'citations',
		'streaming-response', 'code-block', 'tool-result',
		// overlays & casino
		'dropdown-menu', 'drawer', 'bottom-sheet', 'crash', 'mines', 'plinko', 'slide-game',
		'card', 'alert'
	]);
	const PARENT_PREVIEW: Record<string, string> = {
		'select-trigger': 'select', 'select-content': 'select', 'select-item': 'select',
		'select-value': 'select', 'tabs-trigger': 'tabs', 'tabs-list': 'tabs',
		'tabs-content': 'tabs', 'collapsible-trigger': 'collapsible',
		'collapsible-content': 'collapsible', 'collapsible-indicator': 'collapsible',
		'card-header': 'card', 'card-title': 'card', 'card-content': 'card',
		'card-footer': 'card', 'card-description': 'card', 'card-action': 'card',
		'alert-icon': 'alert', 'alert-content': 'alert', 'alert-title': 'alert',
		'alert-description': 'alert', 'alert-action': 'alert', 'alert-close': 'alert',
		'avatar': 'avatar-group', 'radio-group-item': 'radio-group',
		'color-selector-item': 'color-selector', 'color-selector-list': 'color-selector',
		'color-selector-label': 'color-selector',
		'adaptive-stepper-action': 'adaptive-stepper', 'adaptive-stepper-value': 'adaptive-stepper',
		'adaptive-stepper-decrement': 'adaptive-stepper', 'adaptive-stepper-increment': 'adaptive-stepper',
		'digit-swap-glyph': 'digit-swap', 'number-ticker-digit': 'number-ticker',
		'bouncy-accordion-row': 'bouncy-accordion',
		'dropdown-menu-item': 'dropdown-menu', 'dropdown-menu-trigger': 'dropdown-menu',
		'dropdown-menu-content': 'dropdown-menu', 'dropdown-menu-checkbox-item': 'dropdown-menu',
		'dropdown-menu-radio-item': 'dropdown-menu', 'dropdown-menu-radio-group': 'dropdown-menu',
		'dropdown-menu-label': 'dropdown-menu', 'dropdown-menu-separator': 'dropdown-menu',
		'dropdown-menu-shortcut': 'dropdown-menu', 'dropdown-menu-sub': 'dropdown-menu',
		'dropdown-menu-sub-trigger': 'dropdown-menu', 'dropdown-menu-sub-content': 'dropdown-menu',
		'liquid-item': 'adaptive-stepper', 'liquid': 'adaptive-stepper',
		'command-search': 'command-palette', 'use-expandable-action-bar': 'expandable-action-bar',
		'menu': 'dropdown-menu', 'popover-position': 'popover',
		'todo-status-icon': 'todo-list', 'icon-swap': 'prompt-input',
		'clip-resize-frame': 'approval-card', 'agent-disclosure': 'citations',
		'citation': 'citations', 'citation-favicon': 'citations', 'citation-list': 'citations',
		'citation-stack': 'citations', 'use-status-open': 'tool-result',
		'agent-code-line': 'agent-code', 'image-generation-dither': 'image-generation',
		'tool-approval-code': 'tool-approval', 'casino': 'crash',
		'agent-progress': 'loading-states', 'reasoning-text': 'loading-states',
		'thinking-shimmer': 'loading-states', 'expandable-control': 'expandable-button'
	};
	// Slugs covered by the previews/ group files (see ./previews/).
	const GROUP_SLUGS = new Set([
		'bump-chart', 'candlestick-chart', 'composition-chart', 'funnel-chart', 'heat-calendar',
		'liquidity-heatmap', 'order-book', 'price-target-fan', 'returns-calendar', 'sankey-chart',
		'treemap', 'volume-profile', 'xy',
		'agent-activity', 'agent-code', 'approval-card', 'chat-app', 'context-meter', 'file-diff',
		'image-generation', 'loading-states', 'message', 'message-scroller', 'tool-approval',
		'voice-note', 'voice-orb', 'ai-sidebar',
		'popover', 'popover-morph', 'context-menu', 'morphing-modal', 'center-morph-modal',
		'color-picker', 'date-range-picker', 'cylinder-carousel', 'pull-to-refresh', 'combobox',
		'multi-select', 'select-morph', 'breadcrumb',
		'dynamic-island', 'command-palette', 'morphing-search', 'morphing-search-chips',
		'expandable-action-bar', 'overflow-actions', 'expandable-tabs', 'morphing-tabs', 'swipe-deck',
		'swipeable-list', 'notification-stack', 'infinite-masonry', 'project-folder', 'card-folder',
		'swap', 'wallet-card', 'signup-form', 'feedback-widget', 'glitch', 'spotlight', 'stacked',
		'terminal', 'not-found', 'card-dealer', 'bloom-menu', 'knockout-bracket', 'knockout-wheel',
		'availability-scheduler', 'flight-seat-map', 'prediction-market', 'prediction-market-card',
		'file-upload', 'attachment-upload',
		'action-swap', 'action-swap-blur', 'action-swap-cascade', 'action-swap-roll',
		'animated-sidebar', 'bounce-sidebar', 'aspect-ratio', 'animated-toast-stack', 'arc-picker',
		'bookshelf', 'crash-balloon', 'crash-tower', 'dock', 'expanding-arrow-button', 'file-tree',
		'hold-action-button', 'slide-action-button', 'image-viewer', 'morphing-lightbox', 'magnetic',
		'metallic-button', 'magnetic-button', 'stateful-button', 'preview-rail', 'qr-code',
		'wave-reveal', 'shader-background', 'shared-layout-bg', 'smooth-scroll', 'scroll-progress',
		'scroll-reveal', 'scroll-to', 'parallax', 'sortable-list', 'sortable-stack', 'table',
		'text-cascade', 'text-morph', 'text-scramble', 'text-shimmer', 'chromatic-text-reveal',
		'status-icon', 'reaction-picker', 'confetti', 'click-burst', 'timeline', 'expandable-button',
		'expandable-chip', 'sound-kit'
	]);
	const hasPreview = (slug: string) =>
		PREVIEW_SLUGS.has(slug) || GROUP_SLUGS.has(slug) || slug.endsWith('-sound');
	const previewSlug = $derived.by(() => {
		if (hasPreview(entry.slug)) return entry.slug;
		const mapped = PARENT_PREVIEW[entry.slug];
		if (mapped && hasPreview(mapped)) return mapped;
		// Compound parts (select-trigger, dropdown-menu-item, …) fall back to
		// the longest covered prefix: their parent component's preview.
		const parts = entry.slug.split('-');
		for (let i = parts.length - 1; i >= 1; i--) {
			const prefix = parts.slice(0, i).join('-');
			if (hasPreview(prefix)) return prefix;
		}
		return null;
	});
	let mCharts = $state(false);
	let mAgents = $state(false);
	let mOverlay = $state(false);
	let mBlocksA = $state(false);
	let mBlocksB = $state(false);
	let mMotion = $state(false);
	let mSounds = $state(false);

	// Extra preview state/data for the added previews.
	let pvSaved = $state(false);
	let pvVoted = $state(false);
	let pvFollowing = $state(false);
	let pvMuted = $state(false);
	let pvLocked = $state(true);
	let pvPassword = $state('');
	let pvPasswordVisible = $state(false);
	let pvBell = $state(3);
	let pvDrawerOpen = $state(false);
	let pvSheetOpen = $state(false);
	let pvAgentActive = $state(false);
	const PV_LINE_SERIES = [
		{ id: 'this-year', name: 'This year', color: '#2563eb', values: [38, 42, 40, 47, 45, 52, 50, 57, 55, 62, 60, 68] },
		{ id: 'last-year', name: 'Last year', color: '#a1a1aa', values: [32, 35, 34, 38, 37, 41, 40, 44, 43, 47, 46, 50] }
	];
	const PV_CHART_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	const PV_BAR_SERIES = [
		{ id: 'subscriptions', name: 'Subscriptions', color: '#2563eb', values: [120, 102, 84, 48, 36, 24] },
		{ id: 'services', name: 'Services', color: '#38bdf8', values: [70, 60, 49, 28, 21, 14] }
	];
	const PV_REGIONS = ['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East', 'Africa'];
	const PV_SEGMENTS = [
		{ id: 'team', name: 'Team', value: 42900, color: '#2563eb' },
		{ id: 'business', name: 'Business', value: 31250, color: '#38bdf8' },
		{ id: 'enterprise', name: 'Enterprise', value: 22600, color: '#0d9488' },
		{ id: 'starter', name: 'Starter', value: 18400, color: '#fbbf24' }
	];
	const PV_POLLS = [
		{ id: 'yes', label: 'Ship it', votes: 128 },
		{ id: 'no', label: 'Wait', votes: 42 }
	];
	const PV_TODOS = [
		{ id: 'task-1', title: 'Inspect the repository', status: 'completed' as const },
		{ id: 'task-2', title: 'Run the checks', status: 'in-progress' as const, progress: 60 },
		{ id: 'task-3', title: 'Prepare the update', status: 'pending' as const }
	];
	const PV_CITATIONS = [
		{ id: 'motion', title: 'Motion documentation', domain: 'motion.dev', url: 'https://motion.dev/docs/react' },
		{ id: 'wai', title: 'WAI accessibility patterns', domain: 'w3.org', url: 'https://www.w3.org/WAI/ARIA/apg/' }
	];
	let pvPoll = $state<string | undefined>(undefined);
	let pvDonut = $state<string | null>(null);
	const PV_STATUS_HISTORY = Array.from({ length: 48 }, (_, i) => {
		const date = new Date(Date.UTC(2026, 7, 21 + i));
		return {
			id: date.toISOString().slice(0, 10),
			label: date.toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
			status: i === 8 ? ('degraded' as const) : ('operational' as const),
			description: i === 8 ? 'Elevated response times for 12 minutes.' : 'All checks passed.'
		};
	});
</script>

{#snippet pvThumbsIcon()}
	<ThumbsUp class="size-4" />
{/snippet}
{#snippet pvCopyIcon()}
	<PvCopy class="size-4" />
{/snippet}
{#snippet pvDonutTotal()}
	$115K
{/snippet}

{#snippet pvTip()}
	More context
{/snippet}
{#snippet pvBefore()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#d4d4d8_0_14px,#e4e4e7_14px_28px)]"></div>
{/snippet}
{#snippet pvAfter()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#6366f1_0_14px,#a5b4fc_14px_28px)]"></div>
{/snippet}

{#snippet previewFor(s: string)}
	{#if s === 'button-base' || s === 'button'}
		<div class="flex gap-2">
			<Button variant="primary" size="md" sound>Continue</Button>
			<Button variant="secondary" size="md">Cancel</Button>
			<Button variant="outline" size="md">Outline</Button>
		</div>
	{:else if s === 'switch'}
		<Switch bind:checked={pvSwitch} label="Enable notifications" sound />
	{:else if s === 'checkbox'}
		<Checkbox bind:checked={pvCheck} label="Accept terms and conditions" description="One email a month. No spam." />
	{:else if s === 'radio-group' || s === 'radio'}
		<RadioGroup bind:value={pvRadio}>
			<RadioGroupItem value="starter" label="Starter, free" />
			<RadioGroupItem value="pro" label="Pro, $12/mo" />
			<RadioGroupItem value="team" label="Team, $29/mo" />
		</RadioGroup>
	{:else if s === 'input'}
		<Input label="Email" type="email" placeholder="you@example.com" bind:value={pvInput} class="w-72" />
	{:else if s === 'select'}
		<Select bind:value={pvSelect} class="w-56">
			<SelectTrigger><SelectValue placeholder="Select country" /></SelectTrigger>
			<SelectContent>
				<SelectItem value="us" labelText="United States">United States</SelectItem>
				<SelectItem value="id" labelText="Indonesia">Indonesia</SelectItem>
				<SelectItem value="jp" labelText="Japan">Japan</SelectItem>
				<SelectItem value="de" labelText="Germany">Germany</SelectItem>
			</SelectContent>
		</Select>
	{:else if s === 'tabs'}
		<Tabs defaultValue="overview" variant="pill">
			<TabsList>
				<TabsTrigger value="overview">Overview</TabsTrigger>
				<TabsTrigger value="activity">Activity</TabsTrigger>
				<TabsTrigger value="settings">Settings</TabsTrigger>
			</TabsList>
		</Tabs>
	{:else if s === 'tooltip'}
		<Tooltip content={pvTip} side="top" arrow>
			<Button variant="outline" size="md">Hover me</Button>
		</Tooltip>
	{:else if s === 'sparkline'}
		<div class="w-full max-w-64">
			<Sparkline data={PV_SPARK} label="Revenue, last 16 days" variant="area" interactive height={64} />
		</div>
	{:else if s === 'range-slider'}
		<div class="w-full max-w-80"><RangeSlider bind:value={pvSlider} sound aria-label="Volume" /></div>
	{:else if s === 'range-slider-fluid'}
		<div class="w-full max-w-80"><FluidSlider bind:value={pvFluid} label="Opacity" sound aria-label="Opacity" /></div>
	{:else if s === 'range-slider-wave'}
		<div class="w-full max-w-80"><RangeSliderWave bind:value={pvWave} sound aria-label="Wave volume" /></div>
	{:else if s === 'range-slider-bubble'}
		<div class="w-full max-w-80"><BubbleSlider bind:value={pvBubble} sound aria-label="Bubble volume" format={(v) => `${v}%`} /></div>
	{:else if s === 'range-slider-ruler'}
		<div class="w-full max-w-80"><RulerSlider bind:value={pvRuler} step={0.5} unit="kg" sound aria-label="Weight" /></div>
	{:else if s === 'range-slider-inline'}
		<div class="w-full max-w-80"><InlineSlider bind:value={pvInline} label="Brightness" sound aria-label="Brightness" /></div>
	{:else if s === 'wheel-picker'}
		<WheelPicker options={PV_MONTHS} bind:value={pvMonth} aria-label="Month" class="w-40" />
	{:else if s === 'otp-input'}
		<OTPInput length={4} bind:value={pvOtp} aria-label="Passcode" />
	{:else if s === 'like-button'}
		<LikeButton bind:liked={pvLiked} count={128} sound />
	{:else if s === 'star-rating'}
		<StarRating bind:value={pvStars} size={32} />
	{:else if s === 'color-selector'}
		<ColorSelector bind:value={pvColor} name="preview-color">
			<ColorSelectorList>
				{#each PV_SWATCHES as s (s.value)}
					<ColorSelectorItem value={s.value} color={s.value} label={s.label} />
				{/each}
			</ColorSelectorList>
		</ColorSelector>
	{:else if s === 'loader'}
		<Loader variant="morph" size={48} />
	{:else if s === 'animated-badge'}
		<AnimatedBadge status="success" size="md" labelText="Synced">Synced</AnimatedBadge>
	{:else if s === 'animated-number'}
		<AnimatedNumber value={129480} format={(n) => `$${Math.round(n).toLocaleString()}`} class="text-4xl font-semibold" />
	{:else if s === 'number-ticker'}
		<NumberTicker value={pvNumber} class="text-4xl font-semibold" format={(n) => n.toLocaleString('en-US')} />
	{:else if s === 'digit-swap'}
		<DigitSwap value="4242 4242" class="font-mono text-xl tabular-nums" />
	{:else if s === 'before-after-slider'}
		<div class="w-full max-w-sm"><BeforeAfterSlider before={pvBefore} after={pvAfter} /></div>
	{:else if s === 'adaptive-stepper'}
		<AdaptiveStepper bind:value={pvQty} min={0} max={10} name="qty">
			<AdaptiveStepperDecrement />
			<AdaptiveStepperValue />
			<AdaptiveStepperIncrement />
		</AdaptiveStepper>
	{:else if s === 'pagination'}
		<Pagination totalPages={12} bind:page={pvPage} aria-label="Preview pagination" />
	{:else if s === 'theme-toggle'}
		<ThemeToggle bind:dark={pvDark} variant="circle" class="size-6" iconClass="size-6" />
	{:else if s === 'collapsible'}
		<Collapsible class="w-full max-w-sm rounded-2xl border border-border">
			<CollapsibleTrigger>
				Product details
				<CollapsibleIndicator />
			</CollapsibleTrigger>
			<CollapsibleContent>
				<p class="px-3 pb-3 text-sm text-neutral-500">Hand-finished in small batches. Ships plastic-free.</p>
			</CollapsibleContent>
		</Collapsible>
	{:else if s === 'bouncy-accordion'}
		<div class="w-full max-w-sm"><BouncyAccordion items={PV_FAQ} defaultValue="shipping" /></div>
	{:else if s === 'avatar-group'}
		<AvatarGroup members={PV_MEMBERS} max={4} size="lg" label="Project members" />
	{:else if s === 'marquee'}
		<Marquee class="max-w-sm">
			{#each ['Motion', 'Spring', 'Gesture', 'Layout', 'Presence', 'A11y'] as word (word)}
				<span class="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium whitespace-nowrap">{word}</span>
			{/each}
		</Marquee>
	{:else if s === 'tilt-card'}
		<TiltCard class="w-56 border border-border bg-card p-6 text-center">
			<p class="font-semibold">Hover me</p>
			<p class="text-sm text-neutral-500">The card tilts toward your cursor.</p>
		</TiltCard>
	{:else if s === 'text-reveal'}
		<TextReveal text={['Motion that feels', 'considered.']} class="text-3xl font-semibold tracking-tight" />
	{:else if s === 'bookmark-button'}
		<BookmarkButton bind:saved={pvSaved} sound />
	{:else if s === 'upvote-button'}
		<UpvoteButton bind:voted={pvVoted} count={482} sound />
	{:else if s === 'copy-button'}
		<CopyButton value="hello@example.com" sound showLabel />
	{:else if s === 'follow-button'}
		<FollowButton bind:following={pvFollowing} name="Maya Chen" sound />
	{:else if s === 'add-to-cart'}
		<AddToCart sound />
	{:else if s === 'delete-button'}
		<DeleteButton sound onDelete={() => new Promise<void>((resolve) => setTimeout(resolve, 800))} />
	{:else if s === 'download-button'}
		<DownloadButton sound />
	{:else if s === 'send-button'}
		<SendButton sound onSend={() => new Promise<void>((resolve) => setTimeout(resolve, 900))} />
	{:else if s === 'refresh-button'}
		<RefreshButton sound onRefresh={() => new Promise<void>((resolve) => setTimeout(resolve, 1200))} />
	{:else if s === 'share-button'}
		<ShareButton sound />
	{:else if s === 'mute-toggle'}
		<MuteToggle bind:muted={pvMuted} sound />
	{:else if s === 'lock-toggle'}
		<LockToggle bind:locked={pvLocked} sound />
	{:else if s === 'pin-button'}
		<PinButton sound />
	{:else if s === 'clap-button'}
		<ClapButton maxClaps={12} sound />
	{:else if s === 'task-check'}
		<TaskCheck>Mark task complete</TaskCheck>
	{:else if s === 'password-reveal'}
		<PasswordReveal bind:value={pvPassword} bind:visible={pvPasswordVisible} sound class="w-72" />
	{:else if s === 'resend-button'}
		<ResendButton sound />
	{:else if s === 'back-to-top'}
		<div class="text-center">
			<p class="mb-3 text-sm text-muted-foreground">Scroll-safe: appears after scrolling the page.</p>
			<BackToTop sound />
		</div>
	{:else if s === 'message-status'}
		<MessageStatus status="read" showLabel />
	{:else if s === 'poll-vote'}
		<div class="w-full max-w-sm">
			<PollVote options={PV_POLLS} bind:value={pvPoll} sound />
		</div>
	{:else if s === 'notification-bell'}
		<NotificationBell bind:count={pvBell} sound />
	{:else if s === 'line-chart'}
		<div class="w-full max-w-lg">
			<LineChart series={PV_LINE_SERIES} categories={PV_CHART_MONTHS} label="Illustrative monthly revenue" formatValue={(v) => `$${v.toFixed(1)}K`} formatTick={(v) => (v === 0 ? '$0' : `$${v}K`)} />
		</div>
	{:else if s === 'bar-chart'}
		<div class="w-full max-w-lg">
			<BarChart series={PV_BAR_SERIES} categories={PV_REGIONS} label="Illustrative revenue by region" formatValue={(v) => `$${v}K`} formatTick={(v) => (v === 0 ? '$0' : `$${v}K`)} />
		</div>
	{:else if s === 'donut-chart'}
		<div class="w-full max-w-lg">
			<DonutChart segments={PV_SEGMENTS} formatValue={(v) => `$${Math.round(v / 1000)}K`} label="Monthly revenue by plan" selectedId={pvDonut} onSelect={(id: string | null) => (pvDonut = pvDonut === id ? null : id)}>
				<div class="grid items-center gap-6 sm:grid-cols-[minmax(0,15rem)_1fr]">
					<DonutChartPlot>
						<DonutChartCenter totalLabel={pvDonutTotal} />
					</DonutChartPlot>
					<DonutChartLegend />
				</div>
			</DonutChart>
		</div>
	{:else if s === 'status-bar'}
		<div class="w-full max-w-lg">
			<StatusBar data={PV_STATUS_HISTORY} statuses={STATUS_BAR_STATUSES.slice(0, 3)} label="API status">
				<span class="font-medium">API</span>
				<span class="text-muted-foreground">Operational</span>
				<StatusBarPlot />
				<StatusBarTooltip />
			</StatusBar>
		</div>
	{:else if s === 'agent-action-button'}
		<div class="flex items-start gap-8">
			<div class="flex flex-col items-center gap-2">
				<AgentActionButton label="Copy response" active={pvAgentActive} onclick={() => (pvAgentActive = !pvAgentActive)}>
					{@render pvCopyIcon()}
				</AgentActionButton>
				<span class="text-xs text-muted-foreground">Toggle — click me</span>
			</div>
			<div class="flex flex-col items-center gap-2">
				<AgentActionButton label="Like response" active={true} onclick={() => {}}>
					{@render pvThumbsIcon()}
				</AgentActionButton>
				<span class="text-xs text-muted-foreground">Active</span>
			</div>
		</div>
	{:else if s === 'message-bubble'}
		<MessageBubble>
			<MessageBubbleContent>
				<p>Here is the summary you asked for — the checks all pass and the rollout is ready.</p>
			</MessageBubbleContent>
		</MessageBubble>
	{:else if s === 'prompt-input'}
		<div class="w-full max-w-lg">
			<PromptInput placeholder="Send a message…" onSubmit={() => {}} />
		</div>
	{:else if s === 'todo-list'}
		<div class="w-full max-w-sm">
			<TodoList items={PV_TODOS} title="Implementation plan" />
		</div>
	{:else if s === 'citations'}
		<div class="w-full max-w-lg">
			<Citations idPrefix="preview-source" citations={PV_CITATIONS} defaultOpen />
		</div>
	{:else if s === 'streaming-response'}
		<div class="w-full max-w-lg">
			<StreamingResponse status="complete" showActions={false}>
				<p>The release is ready for a focused rollout. Keyboard navigation, error recovery, and reduced-motion behavior are all covered.</p>
			</StreamingResponse>
		</div>
	{:else if s === 'code-block'}
		<div class="w-full max-w-lg">
			<CodeBlock filename="summarize.ts" language="typescript" code={'const total = items.reduce((sum, item) => sum + item.price, 0);'} status="complete" />
		</div>
	{:else if s === 'tool-result'}
		<div class="w-full max-w-lg">
			<ToolResult tool="terminal.run" title="Tests passed" kind="terminal" status="success" meta="2.9s" copyText="12 passed">
				<ToolResultOutput code={'✓ accessibility checks (12)\n✓ unit tests (48)'} />
			</ToolResult>
		</div>
	{:else if s === 'dropdown-menu'}
		<DropdownMenu sound>
			<DropdownMenuTrigger class="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card pr-4 pl-5 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
				Options
				<PvArrowRight class="size-4 text-muted-foreground" />
			</DropdownMenuTrigger>
			<DropdownMenuContent class="w-56">
				<DropdownMenuLabel>My account</DropdownMenuLabel>
				<DropdownMenuItem>Profile<DropdownMenuShortcut>⇧⌘P</DropdownMenuShortcut></DropdownMenuItem>
				<DropdownMenuItem>Billing<DropdownMenuShortcut>⌘B</DropdownMenuShortcut></DropdownMenuItem>
				<DropdownMenuItem>Settings<DropdownMenuShortcut>⌘,</DropdownMenuShortcut></DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	{:else if s === 'drawer'}
		<div class="text-center">
			<Button variant="primary" size="md" onclick={() => (pvDrawerOpen = true)}>Open drawer</Button>
			<Drawer bind:open={pvDrawerOpen} side="right" ariaLabel="Preview drawer" class="gap-4 p-6">
				<h3 class="text-sm font-medium text-foreground">Drawer</h3>
				<p class="text-sm text-muted-foreground">Slides in from the right. Press Esc or click outside to close.</p>
			</Drawer>
		</div>
	{:else if s === 'bottom-sheet'}
		<div class="text-center">
			<Button variant="primary" size="md" onclick={() => (pvSheetOpen = true)}>Open sheet</Button>
			<BottomSheet bind:open={pvSheetOpen} snapPoints={[0.4, 0.85]} title="Quick actions" description="Drag the handle, fling, or swipe down to dismiss.">
				<ul class="divide-y divide-border">
					<li class="py-3 text-sm text-foreground">Share</li>
					<li class="py-3 text-sm text-foreground">Copy link</li>
				</ul>
			</BottomSheet>
		</div>
	{:else if s === 'crash'}
		<div class="w-full max-w-md"><Crash onCashOut={() => {}} /></div>
	{:else if s === 'mines'}
		<div class="w-full max-w-md"><Mines onCashOut={() => {}} /></div>
	{:else if s === 'plinko'}
		<div class="w-full max-w-md"><Plinko rows={12} onLand={() => {}} /></div>
	{:else if s === 'slide-game'}
		<div class="w-full max-w-md"><SlideGame onResult={() => {}} /></div>
	{:else if s === 'card'}
		<Card class="w-80">
			<CardHeader>
				<CardTitle>Pro plan</CardTitle>
				<CardDescription>Everything you need to ship faster.</CardDescription>
			</CardHeader>
			<CardContent>Unlimited projects, priority support, custom domains.</CardContent>
			<CardFooter><span class="text-xs text-muted-foreground">$12/mo</span></CardFooter>
		</Card>
	{:else if s === 'alert'}
		<Alert variant="success" class="max-w-md">
			<AlertIcon />
			<AlertContent>
				<AlertTitle>Changes saved</AlertTitle>
				<AlertDescription>Your profile was updated successfully.</AlertDescription>
			</AlertContent>
			<AlertClose />
		</Alert>
	{:else}
		<div class="max-w-sm text-center">
			<p class="font-medium text-foreground">No inline preview for this component yet</p>
			<p class="mt-1 text-sm text-muted-foreground">
				Read its source below and copy it into your project to try it live.
			</p>
		</div>
	{/if}
{/snippet}

<svelte:window onkeydown={onNavKey} />
<svelte:head>
	<title>{entry.title} — beUI Svelte</title>
</svelte:head>

<div class="grid items-start gap-8 lg:grid-cols-[280px_minmax(0,1fr)] xl:gap-12">
	<!-- Component sidebar: switch components without going back to /directory -->
	<aside class="lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)]" aria-label="Component navigation">
		<button
			type="button"
			aria-expanded={navOpenMobile}
			onclick={() => (navOpenMobile = !navOpenMobile)}
			class="flex w-full items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
		>
			Browse components
			<span class="min-w-0 flex-1 truncate text-left text-muted-foreground">{entry.title}</span>
			<ChevronRight class={cn('size-4 shrink-0 transition-transform duration-150', navOpenMobile && 'rotate-90')} />
		</button>
		<div class={cn('mt-3 lg:mt-0 lg:h-full', navOpenMobile ? 'block' : 'hidden lg:block')}>
			<nav
				aria-label="All components"
				bind:this={navScrollEl}
				class="max-h-[70dvh] overflow-y-auto pb-6 [scrollbar-width:thin] lg:h-full lg:max-h-none lg:border-r lg:border-border lg:pr-5"
			>
				<div class="sticky top-0 z-10 bg-background pb-3">
					<p class="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Components</p>
					<div class="relative mt-3">
						<Search class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
						<input
							bind:this={navSearchEl}
							bind:value={navQuery}
							type="search"
							placeholder="Search…  ( / )"
							aria-label="Search components"
							onkeydown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									submitNavSearch();
								} else if (event.key === 'Escape') {
									navQuery = '';
								}
							}}
							class="h-9 w-full rounded-full border border-border bg-card pr-8 pl-9 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
						/>
						{#if navQuery}
							<button
								type="button"
								aria-label="Clear search"
								onclick={() => {
									navQuery = '';
									navSearchEl?.focus();
								}}
								class="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
							>
								<X class="size-3.5" />
							</button>
						{/if}
					</div>
				</div>
				{#each navGroups as group (group.id)}
					<section class="mt-4">
						<h3>
							<button
								type="button"
								aria-expanded={group.open}
								onclick={() => toggleCollection(group.id)}
								class="flex w-full items-center gap-1.5 rounded-md py-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
							>
								<ChevronRight class={cn('size-3.5 shrink-0 transition-transform duration-150', group.open && 'rotate-90')} />
								{group.label}
								<span class="ml-auto font-normal tabular-nums normal-case">{group.items.length}</span>
							</button>
						</h3>
						{#if group.open}
							<ul class="mt-1 space-y-0.5">
								{#each group.items as item (item.slug)}
									<li>
										<a
											href="/components/{item.slug}"
											data-nav-slug={item.slug}
											aria-current={item.slug === entry.slug ? 'page' : undefined}
											onclick={() => (navOpenMobile = false)}
											class={cn(
												'block truncate rounded-lg px-2.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
												item.slug === entry.slug
													? 'bg-muted font-medium text-foreground'
													: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
											)}
										>
											{item.title}
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				{/each}
				{#if navGroups.length === 0}
					<p class="mt-4 text-sm text-muted-foreground">No component matches “{navQuery}”.</p>
				{/if}
			</nav>
		</div>
	</aside>

	<div class="min-w-0">
<nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
	<a href="/directory" class="transition-colors outline-none hover:text-foreground focus-visible:underline">Directory</a>
	<span aria-hidden="true">/</span>
	<a href="/directory?col={entry.collection}" class="transition-colors outline-none hover:text-foreground focus-visible:underline">{categoryLabel}</a>
	<span aria-hidden="true">/</span>
	<span aria-current="page" class="text-foreground">{entry.title}</span>
</nav>

<header class="mt-6">
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-4xl font-semibold tracking-tight text-foreground">{entry.title}</h1>
		<span class="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
			{categoryLabel}
		</span>
	</div>
	<p class="mt-2 font-mono text-sm text-muted-foreground">{entry.slug}</p>
</header>

<!-- Live preview: the real component, rendered inline -->
<section aria-label="Live preview" class="mt-8">
	<h2 class="text-xl font-semibold tracking-tight text-foreground">Preview</h2>
	<SoundProvider>
		<div class="mt-4 grid min-h-56 place-items-center overflow-hidden rounded-3xl border border-border bg-card px-6 py-10">
			{#key entry.slug}
				{#if previewSlug && PREVIEW_SLUGS.has(previewSlug)}
					{@render previewFor(previewSlug)}
				{:else}
					<PreviewsCharts slug={previewSlug ?? entry.slug} bind:matched={mCharts} />
					<PreviewsAgents slug={previewSlug ?? entry.slug} bind:matched={mAgents} />
					<PreviewsOverlay slug={previewSlug ?? entry.slug} bind:matched={mOverlay} />
					<PreviewsBlocksA slug={previewSlug ?? entry.slug} bind:matched={mBlocksA} />
					<PreviewsBlocksB slug={previewSlug ?? entry.slug} bind:matched={mBlocksB} />
					<PreviewsMotion slug={previewSlug ?? entry.slug} bind:matched={mMotion} />
					<PreviewsSounds slug={previewSlug ?? entry.slug} bind:matched={mSounds} />
					{#if !previewSlug}
						<div class="max-w-sm text-center">
							<p class="font-medium text-foreground">No inline preview for this component yet</p>
							<p class="mt-1 text-sm text-muted-foreground">
								Read its source below and copy it into your project to try it live.
							</p>
						</div>
					{/if}
				{/if}
			{/key}
		</div>
	</SoundProvider>
	<p class="mt-3 text-sm text-muted-foreground">
		This is the component itself, running live. Interact with it, then copy the source below.
	</p>
</section>

<div class="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
	<!-- Source -->
	<section aria-label="Source code" class="min-w-0">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<h2 class="text-xl font-semibold tracking-tight text-foreground">Source</h2>
			<a
				href={githubUrl}
				target="_blank"
				rel="noreferrer"
				class="inline-flex items-center gap-1 text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline"
			>
				View on GitHub
				<ArrowUpRight class="size-3.5" />
			</a>
		</div>

		{#if data.files.length > 1}
			<div class="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Files">
				{#each data.files as file, i (file.path)}
					<button
						type="button"
						role="tab"
						aria-selected={activeFile === i}
						onclick={() => (activeFile = i)}
						class={cn(
							'rounded-full px-3 py-1.5 font-mono text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
							activeFile === i
								? 'bg-primary text-primary-foreground'
								: 'bg-muted text-muted-foreground hover:text-foreground'
						)}
					>
						{file.path.split('/').pop()}
					</button>
				{/each}
			</div>
		{/if}

		<div class="mt-4 overflow-hidden rounded-3xl bg-neutral-950 text-neutral-100">
			<div class="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span class="truncate font-mono text-xs text-neutral-400">{currentFile?.path}</span>
				<button
					type="button"
					onclick={copySource}
					class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40"
				>
					{#if copied}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
				</button>
			</div>
			<div class="source-body max-h-[640px] overflow-auto">
				{#if currentFile}{@html currentFile.html}{/if}
			</div>
		</div>
	</section>

	<!-- Install rail -->
	<aside class="flex flex-col gap-8">
		<section aria-label="Install">
			<h2 class="text-lg font-semibold tracking-tight text-foreground">Install</h2>
			<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
				Fastest way: let your AI agent install it. Copy the prompt into Claude Code, Cursor, or
				any coding agent — it fetches the exact files from GitHub, adds the theme and shared
				dependencies, installs the npm packages, and verifies the build. No manual copy-paste.
			</p>
			<button
				type="button"
				onclick={copyInstallPrompt}
				class="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
			>
				{#if promptCopied}<Check class="size-4" /> Prompt copied — paste it to your agent{:else}<Bot class="size-4" /> Copy prompt for AI agent{/if}
			</button>
			<details class="mt-3">
				<summary class="text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:underline">Preview the prompt</summary>
				<pre class="mt-2 max-h-72 overflow-auto rounded-2xl border border-border bg-card p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-muted-foreground">{installPrompt}</pre>
			</details>
			<p class="mt-3 text-xs leading-relaxed text-muted-foreground">
				Machine-readable version:
				<a href="/components/{entry.slug}/install.json" class="font-mono underline underline-offset-2 outline-none hover:text-foreground focus-visible:text-foreground">install.json</a>
				— every file, shared dependency, and npm package in one fetch.
			</p>
			<h3 class="mt-7 text-sm font-medium text-foreground">Manual install</h3>
			<ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
				<li>Paste <code class="font-mono text-foreground">src/lib/theme.css</code> into your globals CSS once.</li>
				<li>Copy every file listed below, keeping the folder layout — imports are relative.</li>
				<li>Copy every shared file listed below that you do not have yet.</li>
				{#if data.libraries.length > 0}
					<li>Install: <code class="font-mono text-foreground">{data.libraries.join(' ')}</code></li>
				{/if}
			</ol>
			<div class="mt-4 rounded-2xl border border-border bg-card p-4">
				<p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">Files to copy</p>
				<ul class="mt-2 space-y-1 font-mono text-xs break-all text-foreground">
					{#each data.files as file (file.path)}
						<li>src/{file.path}</li>
					{/each}
				</ul>
				{#if data.shared.length > 0}
					<p class="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">Shared files</p>
					<ul class="mt-2 space-y-1 font-mono text-xs break-all text-muted-foreground">
						{#each data.shared as f (f)}
							<li>src/{f}</li>
						{/each}
					</ul>
				{/if}
			</div>
		</section>

		{#if data.related.length > 0}
			<section aria-label="Related components">
				<h2 class="text-lg font-semibold tracking-tight text-foreground">Related</h2>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each data.related as rel (rel.slug)}
						<a
							href="/components/{rel.slug}"
							class="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{rel.title}
						</a>
					{/each}
				</div>
			</section>
		{/if}
	</aside>
</div>

<!-- Prev / next -->
<nav aria-label="More components" class="mt-14 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
	{#if data.prev}
		<a
			href="/components/{data.prev.slug}"
			class="group rounded-3xl border border-border bg-card p-5 outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				<ArrowLeft class="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Previous
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.prev.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.prev.slug}</span>
		</a>
	{:else}
		<span></span>
	{/if}
	{#if data.next}
		<a
			href="/components/{data.next.slug}"
			class="group rounded-3xl border border-border bg-card p-5 text-right outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				Next <ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5" />
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.next.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.next.slug}</span>
		</a>
	{/if}
</nav>
	</div>
</div>

<style>
	/* Shiki emits its own <pre>; blend it into the dark source panel. */
	.source-body :global(pre) {
		margin: 0;
		padding: 1.25rem;
		background: transparent !important;
		font-family: var(--font-mono);
		font-size: 12.5px;
		line-height: 1.625;
		overflow: visible;
	}
	.source-body :global(pre code) {
		font-family: inherit;
	}
</style>
