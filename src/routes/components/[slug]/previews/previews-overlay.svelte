<script lang="ts">
	import {
		Ban,
		Bell,
		Blocks,
		Box,
		Check,
		CheckCircle2,
		ChevronDown,
		Circle,
		CloudOff,
		Component as ComponentIcon,
		Copy,
		Download,
		Eye,
		GitPullRequest,
		Layers3,
		Lock,
		MessageCircle,
		Pencil,
		ScanFace,
		ScrollText,
		ShieldCheck,
		Trash2,
		X
	} from 'lucide-svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import Popover from '$lib/components/motion/popover.svelte';
	import PopoverTrigger from '$lib/components/motion/popover-trigger.svelte';
	import PopoverContent from '$lib/components/motion/popover-content.svelte';
	import MorphPopover from '$lib/components/motion/popover-morph.svelte';
	import MorphPopoverTrigger from '$lib/components/motion/popover-morph-trigger.svelte';
	import MorphPopoverContent from '$lib/components/motion/popover-morph-content.svelte';
	import ContextMenu from '$lib/components/motion/context-menu.svelte';
	import ContextMenuCheckboxItem from '$lib/components/motion/context-menu-checkbox-item.svelte';
	import ContextMenuContent from '$lib/components/motion/context-menu-content.svelte';
	import ContextMenuItem from '$lib/components/motion/context-menu-item.svelte';
	import ContextMenuLabel from '$lib/components/motion/context-menu-label.svelte';
	import ContextMenuSeparator from '$lib/components/motion/context-menu-separator.svelte';
	import ContextMenuShortcut from '$lib/components/motion/context-menu-shortcut.svelte';
	import ContextMenuTrigger from '$lib/components/motion/context-menu-trigger.svelte';
	import MorphingModal from '$lib/components/motion/morphing-modal.svelte';
	import CenterMorphModal from '$lib/components/motion/center-morph-modal.svelte';
	import CenterMorphModalContent from '$lib/components/motion/center-morph-modal-content.svelte';
	import CenterMorphModalTrigger from '$lib/components/motion/center-morph-modal-trigger.svelte';
	import ColorPicker from '$lib/components/motion/color-picker/root.svelte';
	import ColorPickerArea from '$lib/components/motion/color-picker/area.svelte';
	import ColorPickerAlpha from '$lib/components/motion/color-picker/alpha.svelte';
	import ColorPickerContent from '$lib/components/motion/color-picker/content.svelte';
	import ColorPickerEyeDropper from '$lib/components/motion/color-picker/eye-dropper.svelte';
	import ColorPickerHexInput from '$lib/components/motion/color-picker/hex-input.svelte';
	import ColorPickerHue from '$lib/components/motion/color-picker/hue.svelte';
	import ColorPickerPreset from '$lib/components/motion/color-picker/preset.svelte';
	import ColorPickerPresets from '$lib/components/motion/color-picker/presets.svelte';
	import ColorPickerSwatch from '$lib/components/motion/color-picker/swatch.svelte';
	import ColorPickerTrigger from '$lib/components/motion/color-picker/trigger.svelte';
	import CylinderCarousel from '$lib/components/motion/cylinder-carousel.svelte';
	import PullToRefresh from '$lib/components/motion/pull-to-refresh.svelte';
	import DateRangePicker from '$lib/components/motion/date-range-picker/root.svelte';
	import DateRangePickerCalendar from '$lib/components/motion/date-range-picker/calendar.svelte';
	import DateRangePickerClear from '$lib/components/motion/date-range-picker/clear.svelte';
	import DateRangePickerContent from '$lib/components/motion/date-range-picker/content.svelte';
	import DateRangePickerFooter from '$lib/components/motion/date-range-picker/footer.svelte';
	import DateRangePickerGrid from '$lib/components/motion/date-range-picker/grid.svelte';
	import DateRangePickerHeader from '$lib/components/motion/date-range-picker/header.svelte';
	import DateRangePickerSelection from '$lib/components/motion/date-range-picker/selection.svelte';
	import DateRangePickerTrigger from '$lib/components/motion/date-range-picker/trigger.svelte';
	import type { DateRange } from '$lib/components/motion/date-range-picker/types';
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
	import Breadcrumb from '$lib/components/motion/breadcrumb.svelte';
	import BreadcrumbList from '$lib/components/motion/breadcrumb-list.svelte';

  const SLUGS = new Set(['popover','popover-morph','context-menu','morphing-modal','center-morph-modal','color-picker','date-range-picker','cylinder-carousel','pull-to-refresh','combobox','multi-select','select-morph','breadcrumb']);
  let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
  $effect(() => { matched = SLUGS.has(slug); });

	const ACTIONS = [
		{ icon: Pencil, label: 'Edit' },
		{ icon: Copy, label: 'Duplicate' },
		{ icon: Trash2, label: 'Delete' }
	];
	let morphOpen = $state(false);

	let ctxMessage = $state<string | null>(null);
	let offline = $state(false);

	type MorphView = 'options' | 'private-key' | 'recovery' | null;
	let morphView = $state<MorphView>(null);
	const words = [
		'mountain',
		'river',
		'candle',
		'harbor',
		'amber',
		'violet',
		'spring',
		'ocean',
		'marble',
		'thunder',
		'willow',
		'crystal'
	];

	const PRESETS = [
		{ value: '#3478f6', label: 'Blue' },
		{ value: '#e66aa4', label: 'Pink' },
		{ value: '#e55656', label: 'Red' },
		{ value: '#65a65a', label: 'Green' },
		{ value: '#169d83', label: 'Teal' }
	];
	let color = $state('#3478f6');

	const period = (() => {
		const now = new Date();
		const date = (daysAgo: number) => {
			const day = new Date(now);
			day.setDate(day.getDate() - daysAgo);
			return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
		};
		return { today: date(0), weekStart: date(6) };
	})();
	let rangeValue = $state<DateRange | null>({ from: period.weekStart, to: period.today });

	const SLIDES = [
		{ name: 'Dithering', bg: 'linear-gradient(135deg,#1a1030,#b98cff)' },
		{ name: 'Metaballs', bg: 'radial-gradient(circle at 35% 35%,#e8e8ef,#8a8a9a 55%,#1a1a22)' },
		{ name: 'Warp', bg: 'conic-gradient(from 40deg,#c8ff00,#3a5a00,#c8ff00,#88bb00)' },
		{ name: 'God rays', bg: 'linear-gradient(160deg,#6a7bff,#00114d)' },
		{ name: 'Swirl', bg: 'radial-gradient(circle at 60% 40%,#ffd1a8,#ff6a3d 60%,#b31a57)' },
		{ name: 'Mesh', bg: 'linear-gradient(120deg,#e0eaff 0%,#241d9a 55%,#f75092)' },
		{ name: 'Voronoi', bg: 'linear-gradient(135deg,#ff8247,#ffe53d)' },
		{ name: 'Neuro noise', bg: 'linear-gradient(150deg,#ffffff,#47a6ff 55%,#000000)' }
	];
	let carouselVariant = $state<'concave' | 'convex'>('concave');
	let slideIndex = $state(0);

	const initialUpdates = [
		{ id: 1, icon: GitPullRequest, title: 'Motion review approved', detail: 'The pull request is ready to merge.', time: '4m' },
		{ id: 2, icon: MessageCircle, title: 'New component feedback', detail: 'The spring feels much closer to native now.', time: '18m' },
		{ id: 3, icon: CheckCircle2, title: 'Registry checks passed', detail: 'All component files resolved successfully.', time: '31m' },
		{ id: 4, icon: Bell, title: 'Preview deployed', detail: 'The latest build is ready to inspect.', time: '1h' },
		{ id: 5, icon: MessageCircle, title: 'Docs comment resolved', detail: 'The usage example now covers async refreshes.', time: '2h' }
	] as const;
	let refreshCount = $state(0);
	let latestUpdate = $state<number | null>(null);
	const updates = $derived(
		latestUpdate
			? [
					{ id: latestUpdate, icon: Bell, title: 'You’re all caught up', detail: 'The activity feed was refreshed just now.', time: 'now' },
					...initialUpdates
				]
			: initialUpdates
	);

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

	const crumbItems = PATH.map((label) => ({ id: label, label }));
</script>

{#snippet morphHeader(title: string)}
	<div class="mb-4 flex items-center justify-between">
		<h2 class="text-base font-medium text-foreground">{title}</h2>
		<button
			type="button"
			onclick={() => (morphView = null)}
			aria-label="Close"
			class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
		>
			<X class="h-4 w-4" aria-hidden="true" />
		</button>
	</div>
{/snippet}

{#snippet workspaceMark(value: string)}
	{@const workspaceEntry = WORKSPACES.find((item) => item.value === value)}
	{#if workspaceEntry}
		{@const Icon = workspaceEntry.icon}
		<span class={`grid size-7 shrink-0 place-items-center rounded-full ${workspaceEntry.color}`}>
			<Icon class="size-3.5" />
		</span>
	{/if}
{/snippet}

{#if slug === 'popover'}
	<Popover side="bottom" align="start">
		<PopoverTrigger asChild>
			<Button variant="secondary">Edit profile</Button>
		</PopoverTrigger>
		<PopoverContent class="w-72">
			<p class="text-sm font-medium text-foreground">Dimensions</p>
			<p class="mt-1 text-xs text-muted-foreground">Set the width and height for the layer.</p>
			<div class="mt-3 flex flex-col gap-2">
				<label class="flex items-center justify-between gap-3 text-sm">
					<span class="text-muted-foreground">Width</span>
					<input
						value="100%"
						class="h-8 w-32 rounded-full border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
					/>
				</label>
				<label class="flex items-center justify-between gap-3 text-sm">
					<span class="text-muted-foreground">Height</span>
					<input
						value="auto"
						class="h-8 w-32 rounded-full border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
					/>
				</label>
			</div>
		</PopoverContent>
	</Popover>
{:else if slug === 'popover-morph'}
	<MorphPopover bind:open={morphOpen}>
		<MorphPopoverTrigger asChild>
			<button
				type="button"
				class="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
			>
				Options
				<ChevronDown class="h-4 w-4 text-muted-foreground" />
			</button>
		</MorphPopoverTrigger>
		<MorphPopoverContent align="start" class="w-48 p-2">
			{#each ACTIONS as action (action.label)}
				<button
					type="button"
					onclick={() => (morphOpen = false)}
					class="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
				>
					<action.icon class="h-4 w-4 text-muted-foreground" />
					{action.label}
				</button>
			{/each}
		</MorphPopoverContent>
	</MorphPopover>
{:else if slug === 'context-menu'}
	<div class="flex flex-col items-center gap-2">
		<ContextMenu>
			<ContextMenuTrigger asChild>
				<button
					type="button"
					class="inline-flex h-24 w-48 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-[#e7bb61] px-4 text-sm font-medium text-foreground outline-none transition-transform duration-150 hover:border-border-strong active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:ring-offset-4 focus-visible:ring-offset-background dark:bg-[#bd8d36]"
				>
					<span>Project folder</span>
					<span class="text-xs font-normal text-foreground/70">Right-click on me</span>
				</button>
			</ContextMenuTrigger>
			<ContextMenuContent ariaLabel="Folder actions" class="w-60">
				<ContextMenuLabel>Project files</ContextMenuLabel>
				<ContextMenuItem textValue="Open" onSelect={() => (ctxMessage = 'Folder opened')}>
					<Eye aria-hidden="true" class="h-4 w-4" />
					Open
					<ContextMenuShortcut>↵</ContextMenuShortcut>
				</ContextMenuItem>
				<ContextMenuItem textValue="Rename" onSelect={() => (ctxMessage = 'Ready to rename')}>
					<Pencil aria-hidden="true" class="h-4 w-4" />
					Rename
					<ContextMenuShortcut>R</ContextMenuShortcut>
				</ContextMenuItem>
				<ContextMenuItem textValue="Duplicate" onSelect={() => (ctxMessage = 'Folder duplicated')}>
					<Copy aria-hidden="true" class="h-4 w-4" />
					Duplicate
					<ContextMenuShortcut>⌘D</ContextMenuShortcut>
				</ContextMenuItem>
				<ContextMenuItem textValue="Download" onSelect={() => (ctxMessage = 'Download started')}>
					<Download aria-hidden="true" class="h-4 w-4" />
					Download
				</ContextMenuItem>
				<ContextMenuSeparator />
				<ContextMenuCheckboxItem
					textValue="Keep offline"
					checked={offline}
					closeOnSelect={false}
					onCheckedChange={(checked) => {
						offline = checked;
						ctxMessage = checked ? 'Available offline' : 'Online only';
					}}
				>
					<CloudOff aria-hidden="true" class="h-4 w-4" />
					Keep offline
				</ContextMenuCheckboxItem>
				<ContextMenuSeparator />
				<ContextMenuItem
					tone="destructive"
					textValue="Move to trash"
					onSelect={() => (ctxMessage = 'Moved to trash')}
				>
					<Trash2 aria-hidden="true" class="h-4 w-4" />
					Move to trash
					<ContextMenuShortcut>⌘⌫</ContextMenuShortcut>
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
		<div class="h-4">
			{#if ctxMessage}
				<span class="flex items-center gap-1 text-[11px] text-muted-foreground">
					<Check aria-hidden="true" class="h-3 w-3 text-success" />
					{ctxMessage}
				</span>
			{:else}
				<span class="text-[11px] text-muted-foreground">or long-press · Shift + F10</span>
			{/if}
		</div>
	</div>
{:else if slug === 'morphing-modal'}
	<div class="flex flex-col items-center gap-3">
		<button
			type="button"
			onclick={() => (morphView = 'options')}
			class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground press hover:border-(--color-border-strong)"
		>
			Open wallet options
		</button>
		<MorphingModal viewId={morphView} onClose={() => (morphView = null)}>
			{#if morphView === 'options'}
				<div>
					{@render morphHeader('Options')}
					<div class="flex flex-col gap-2">
						<button
							type="button"
							onclick={() => (morphView = 'private-key')}
							class="flex w-full items-center gap-3 rounded-full bg-foreground/[0.04] px-4 py-3 text-sm font-medium text-foreground transition-colors press hover:bg-foreground/[0.08]"
						>
							<Lock class="h-4 w-4" />
							View Private Key
						</button>
						<button
							type="button"
							onclick={() => (morphView = 'recovery')}
							class="flex w-full items-center gap-3 rounded-full bg-foreground/[0.04] px-4 py-3 text-sm font-medium text-foreground transition-colors press hover:bg-foreground/[0.08]"
						>
							<ScrollText class="h-4 w-4" />
							View Recovery Phrase
						</button>
						<button
							type="button"
							onclick={() => (morphView = null)}
							class="flex w-full items-center gap-3 rounded-full bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive transition-colors press hover:bg-destructive/15"
						>
							<Trash2 class="h-4 w-4" />
							Remove Wallet
						</button>
					</div>
				</div>
			{:else if morphView === 'private-key'}
				<div>
					<div class="mb-3 flex items-start justify-between">
						<Lock class="h-5 w-5 text-foreground" />
						<button
							type="button"
							onclick={() => (morphView = 'options')}
							aria-label="Back"
							class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
						>
							<X class="h-4 w-4" aria-hidden="true" />
						</button>
					</div>
					<h2 class="text-xl font-medium tracking-tight text-foreground">Private Key</h2>
					<p class="mt-2 text-sm text-muted-foreground">
						Your Private Key is the key used to back up your wallet. Keep it secret and secure
						at all times.
					</p>
					<hr class="my-4 border-border" />
					<ul class="flex flex-col gap-2.5 text-sm text-muted-foreground">
						<li class="flex items-center gap-2.5">
							<ShieldCheck class="h-4 w-4" /> Keep your private key safe
						</li>
						<li class="flex items-center gap-2.5">
							<ScrollText class="h-4 w-4" /> Don't share it with anyone else
						</li>
						<li class="flex items-center gap-2.5">
							<Ban class="h-4 w-4" /> If you lose it, we can't recover it
						</li>
					</ul>
					<div class="mt-5 flex gap-2">
						<button
							type="button"
							onclick={() => (morphView = 'options')}
							class="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-foreground/[0.06] text-sm font-medium text-foreground press"
						>
							Cancel
						</button>
						<button
							type="button"
							onclick={() => (morphView = 'options')}
							class="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground press"
						>
							<ScanFace class="h-4 w-4" />
							Reveal
						</button>
					</div>
				</div>
			{:else if morphView === 'recovery'}
				<div>
					<div class="mb-3 flex items-start justify-between">
						<ScrollText class="h-5 w-5 text-foreground" />
						<button
							type="button"
							onclick={() => (morphView = 'options')}
							aria-label="Back"
							class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
						>
							<X class="h-4 w-4" aria-hidden="true" />
						</button>
					</div>
					<h2 class="text-xl font-medium tracking-tight text-foreground">Recovery Phrase</h2>
					<p class="mt-2 text-sm text-muted-foreground">
						12 words you can use to restore your wallet on any device. Write them down somewhere
						safe.
					</p>
					<div class="mt-4 grid grid-cols-3 gap-2">
						{#each words as word, i (word)}
							<div
								class="rounded-full border border-border bg-background/40 px-2 py-1.5 text-xs text-foreground"
							>
								<span class="mr-1 text-muted-foreground">{i + 1}.</span>
								{word}
							</div>
						{/each}
					</div>
					<button
						type="button"
						onclick={() => (morphView = 'options')}
						class="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground press"
					>
						Done
					</button>
				</div>
			{/if}
		</MorphingModal>
	</div>
{:else if slug === 'center-morph-modal'}
	<CenterMorphModal>
		<CenterMorphModalTrigger asChild>
			<button
				type="button"
				class="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
			>
				Open modal
			</button>
		</CenterMorphModalTrigger>
		<CenterMorphModalContent ariaLabel="beUI Pro" ariaDescribedBy="center-morph-pro-description">
			<div class="p-7 sm:p-8">
				<p class="text-sm font-medium text-muted-foreground">beUI Pro</p>
				<h2 class="mt-5 max-w-xs pr-8 text-2xl font-medium tracking-tight text-foreground">
					Ship the whole experience.
				</h2>
				<p id="center-morph-pro-description" class="mt-3 text-sm leading-relaxed text-muted-foreground">
					Go beyond individual components with premium animated sections and complete Next.js
					templates.
				</p>
				<div class="mt-7 space-y-3 border-y border-border py-5">
					{#each ['Premium animated sections', 'Complete Next.js templates', 'Editable source and private registry'] as feature (feature)}
						<div class="flex items-center gap-3 text-sm text-foreground">
							<Check class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
							<span>{feature}</span>
						</div>
					{/each}
				</div>
				<a
					href="https://pro.beui.dev/?utm_source=beui&utm_medium=component_preview&utm_campaign=center_morph_modal"
					target="_blank"
					rel="noreferrer"
					class="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
				>
					Explore beUI Pro
				</a>
			</div>
		</CenterMorphModalContent>
	</CenterMorphModal>
{:else if slug === 'color-picker'}
	<div class="flex flex-col items-center gap-3">
		<ColorPicker aria-label="Brand color" bind:value={color}>
			<ColorPickerTrigger />
			<ColorPickerContent aria-label="Brand color">
				<ColorPickerArea />
				<div class="flex items-center gap-3">
					<ColorPickerEyeDropper />
					<div class="flex flex-1 flex-col gap-3">
						<ColorPickerHue />
						<ColorPickerAlpha />
					</div>
				</div>
				<div class="flex items-center gap-1.5">
					<ColorPickerHexInput />
					<ColorPickerSwatch />
				</div>
				<ColorPickerPresets aria-label="Presets" class="justify-between px-0.5 pt-1">
					{#each PRESETS as preset (preset.value)}
						<ColorPickerPreset value={preset.value} label={preset.label} />
					{/each}
				</ColorPickerPresets>
			</ColorPickerContent>
		</ColorPicker>
		<p class="text-xs text-neutral-500">Current: <span class="font-mono">{color}</span></p>
	</div>
{:else if slug === 'date-range-picker'}
	<div class="flex flex-col items-center gap-3">
		<DateRangePicker
			label="Reporting period"
			defaultMonth={period.today}
			bind:value={rangeValue}
			max={period.today}
		>
			<DateRangePickerTrigger />
			<DateRangePickerContent>
				<DateRangePickerCalendar class="w-full rounded-none border-0">
					<DateRangePickerHeader />
					<DateRangePickerGrid />
					<DateRangePickerFooter>
						<div class="flex items-center justify-between gap-2">
							<DateRangePickerSelection />
							<DateRangePickerClear />
						</div>
					</DateRangePickerFooter>
				</DateRangePickerCalendar>
			</DateRangePickerContent>
		</DateRangePicker>
		<p class="text-xs text-neutral-500 tabular-nums">
			Range: {rangeValue ? `${rangeValue.from} → ${rangeValue.to ?? '…'}` : '—'}
		</p>
	</div>
{:else if slug === 'cylinder-carousel'}
	<div class="flex w-full max-w-2xl flex-col items-center gap-4">
		<div class="flex gap-1 rounded-full border border-border bg-background p-1">
			{#each ['concave', 'convex'] as v (v)}
				<button
					type="button"
					aria-pressed={carouselVariant === v}
					onclick={() => (carouselVariant = v as 'concave' | 'convex')}
					class="rounded-full px-3.5 py-1.5 text-xs font-medium {carouselVariant === v
						? 'bg-foreground text-background'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{v === 'concave' ? 'Concave' : 'Convex'}
				</button>
			{/each}
		</div>
		<div
			class="w-full rounded-3xl border border-border/60 bg-muted/20 py-6 [clip-path:inset(0_round_1.5rem)]"
		>
			<CylinderCarousel
				itemCount={SLIDES.length}
				variant={carouselVariant}
				itemSize={230}
				height={310}
				onIndexChange={(i) => (slideIndex = i)}
				class="w-full"
			>
				{#snippet children({ index }: { index: number })}
					<div
						class="flex h-full w-full items-end justify-center overflow-hidden rounded-full border border-border/40 pb-5"
						style="background: {SLIDES[index].bg};"
					>
						<span
							class="rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm"
						>
							{SLIDES[index].name}
						</span>
					</div>
				{/snippet}
			</CylinderCarousel>
		</div>
		<p class="text-xs text-muted-foreground">
			Drag, scroll or use arrow keys to roll — centered: {SLIDES[slideIndex].name}
		</p>
	</div>
{:else if slug === 'pull-to-refresh'}
	<div class="w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-background shadow-2xl">
		<PullToRefresh
			aria-label="Activity feed"
			class="h-[30rem]"
			onRefresh={async () => {
				await new Promise((resolve) => setTimeout(resolve, 900));
				refreshCount += 1;
				latestUpdate = Date.now();
			}}
		>
			<header
				class="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/90 px-5 py-4 backdrop-blur-md"
			>
				<div>
					<p class="font-medium text-foreground">Activity</p>
					<p class="text-xs text-muted-foreground">Pull down to check for updates</p>
				</div>
				<span
					class="rounded-full bg-muted px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
				>
					{refreshCount ? `${refreshCount} refreshed` : 'live'}
				</span>
			</header>
			<div class="divide-y divide-border px-2 pb-3">
				{#each updates as update (update.id)}
					<article class="flex gap-3 px-3 py-4">
						<div
							class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm"
						>
							<update.icon class="h-4 w-4" />
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex items-start justify-between gap-3">
								<p class="text-sm font-medium text-foreground">{update.title}</p>
								<span class="shrink-0 font-mono text-[11px] text-muted-foreground">{update.time}</span>
							</div>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">{update.detail}</p>
						</div>
					</article>
				{/each}
			</div>
		</PullToRefresh>
	</div>
{:else if slug === 'combobox'}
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
											<span class="block truncate font-medium text-foreground">{item.label}</span>
											<span class="block truncate text-xs text-muted-foreground">{item.detail}</span>
										</span>
									</span>
								</ComboboxItem>
							{/each}
						</ComboboxGroup>
					{/each}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
		<p class="mt-2 text-xs text-neutral-400">Value: {workspace}</p>
	</div>
{:else if slug === 'multi-select'}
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
		<p class="mt-2 text-xs text-neutral-400">Values: {teams.join(', ')}</p>
	</div>
{:else if slug === 'select-morph'}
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
		<p class="mt-2 text-xs text-neutral-400">Value: {framework}</p>
	</div>
{:else if slug === 'breadcrumb'}
	<div class="w-full max-w-lg">
		<Breadcrumb class="min-h-[4.25rem] sm:min-h-8">
			<BreadcrumbList maxItems={3} items={crumbItems} />
		</Breadcrumb>
	</div>
{/if}
