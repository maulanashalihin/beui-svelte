<script lang="ts" module>
	import type { ComponentType, Snippet, SvelteComponent } from 'svelte';

	/** A Lucide icon component. `lucide-svelte` icons are class components, so
	 * the field is typed through `ComponentType` with just a `class` prop. */
	export type CommandItemIcon = ComponentType<SvelteComponent<{ class?: string }>>;

	export type CommandItem = {
		/** Unique key for the command, also stored in the recent list. */
		id: string;
		/** Name shown in the row and matched by search. */
		label: string;
		/** Heading the command is listed under; also searched. Default: "Results" */
		group?: string;
		/** Shortcut text shown as a key at the row end, such as "⌘K". */
		hint?: string;
		/** Extra search terms, such as aliases, that match this command. */
		keywords?: string[];
		/** Lucide icon shown before the label. */
		icon?: CommandItemIcon;
		/** Content shown after the label, such as a status tag. */
		badge?: string | Snippet;
		/** Called when the command is chosen, before the palette closes. */
		onSelect: () => void;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const commandPaletteMessages = {
		placeholder: 'Type a command or search…',
		empty: 'No results found.',
		close: 'Close command palette',
		dialog: 'Command palette',
		list: 'Commands',
		results: 'Results',
		navigate: 'Navigate',
		select: 'Select',
		dismiss: 'Close',
		recent: 'Recent',
		clearRecent: 'Clear recent'
	};

	export type CommandPaletteMessages = typeof commandPaletteMessages;

	export interface CommandPaletteProps {
		/** Commands to search, each with a label, optional group and an `onSelect` action. */
		items: CommandItem[];
		/** Opens with Cmd/Ctrl + this key. Default: "k" */
		shortcut?: string;
		/** Hint text in the search field. Default: "Type a command or search…" */
		placeholder?: string;
		/** Text shown when no command matches. Default: "No results found." */
		emptyMessage?: string;
		/** Whether the palette is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Called with the new open state when the palette opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Override any built-in string. `results` names items without a `group`. */
		labels?: Partial<CommandPaletteMessages>;
		/**
		 * Remember the commands people pick and list them first, under "Recent",
		 * while the search is empty. Saved in localStorage; pass a string to choose
		 * the storage key. Default: off
		 */
		recent?: boolean | string;
		/** How many recent commands to keep. Default: 5 */
		recentLimit?: number;
		/** Classes for the dialog panel. */
		class?: string;
	}

	const RECENT_KEY = 'beui-command-palette-recent';

	/** Recent command ids, newest first. Storage can be blocked or hold junk. */
	function readRecent(key: string): string[] {
		try {
			const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
			return Array.isArray(value)
				? value.filter((id): id is string => typeof id === 'string')
				: [];
		} catch {
			return [];
		}
	}

	function writeRecent(key: string, ids: string[]) {
		try {
			if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
			else localStorage.removeItem(key);
		} catch {
			// Storage blocked (private mode, quota): recents just don't persist.
		}
	}

	// Opened by a shortcut many times a day, so it must read as instant: a short
	// fade and drop, no scale, and an exit that mirrors it a little faster.
	const PANEL_IN_MS = 180;
	const PANEL_OUT_MS = 140;
	const DROP_PX = 8;
	// The active row's tint follows arrow keys; a short tween keeps it on the row
	// without lag or overshoot.
	const HIGHLIGHT_MS = 150;

	// Fixed sizes the list height is computed from; keep in step with the
	// classes below (p-2, label pt-1.5 pb-1 with a 16px line, mb-2, h-9 rows).
	const LIST_PAD = 16;
	const GROUP_LABEL = 26;
	const GROUP_GAP = 8;
	const ROW = 36;
	// Room for the empty state when nothing matches a short list.
	const LIST_MIN = 160;
	// The list's tallest size (22rem); it may be shorter on short screens.
	const LIST_MAX = 352;

	type Entry =
		| { kind: 'label'; key: string; group: string; size: number; start: number }
		| {
				kind: 'row';
				key: string;
				item: CommandItem;
				index: number;
				size: number;
				start: number;
		  };

	const KEY =
		'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border px-1 font-sans text-[11px] text-muted-foreground';
</script>

<script lang="ts">
	import { Search } from 'lucide-svelte';
	import { onMount, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { useTouchCapable } from '../../hooks/use-touch-capable.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';
	import { searchCommands } from './command-search';

	let {
		items,
		shortcut = 'k',
		placeholder: placeholderProp,
		emptyMessage: emptyMessageProp,
		open: openProp = $bindable(),
		onOpenChange,
		labels,
		recent = false,
		recentLimit = 5,
		class: className
	}: CommandPaletteProps = $props();

	const t = useMessages('commandPalette', commandPaletteMessages, () => labels);
	const placeholder = $derived(placeholderProp ?? t('placeholder'));
	const emptyMessage = $derived(emptyMessageProp ?? t('empty'));

	let internalOpen = $state(false);
	const controlled = $derived(openProp !== undefined);
	const open = $derived(controlled ? (openProp ?? false) : internalOpen);

	function setOpen(v: boolean) {
		if (!controlled) internalOpen = v;
		else openProp = v;
		onOpenChange?.(v);
	}

	const presence = usePresence(
		() => open,
		() => PANEL_OUT_MS
	);

	let query = $state('');
	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const reduce = useReducedMotion();
	const canTouch = useTouchCapable();

	let inputEl = $state<HTMLInputElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);
	let listClientH = $state(0);
	let scrollTopState = $state(0);

	$effect(() => {
		const key = shortcut;
		const onKey = (e: KeyboardEvent) => {
			if (
				(e.metaKey || e.ctrlKey) &&
				e.key.toLowerCase() === key.toLowerCase()
			) {
				e.preventDefault();
				setOpen(!untrack(() => open));
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	// A modal dialog: Tab stays inside, Escape closes, and focus goes back to
	// whatever opened it.
	useFocusTrap(
		() => open,
		() => panelEl,
		{ onEscape: () => setOpen(false) }
	);
	useScrollLock(() => open);

	// Panel and backdrop travel: fade and drop in, mirrored a little faster out.
	const panelProg = new Tween(0, { duration: PANEL_IN_MS, easing: easeOut });
	const backdropProg = new Tween(0, { duration: PANEL_IN_MS, easing: easeOut });
	$effect(() => {
		const isOpen = open;
		const dur = isOpen ? PANEL_IN_MS : PANEL_OUT_MS;
		void panelProg.set(isOpen ? 1 : 0, { duration: dur, easing: easeOut });
		void backdropProg.set(isOpen ? 1 : 0, { duration: dur, easing: easeOut });
	});

	const filtered = $derived(searchCommands(items, query));

	const recentKey = $derived(
		recent ? (typeof recent === 'string' ? recent : RECENT_KEY) : null
	);
	// A palette rendered already open has no opening transition to catch, so
	// the first read touches storage too. On the server the read finds no
	// storage and returns nothing; the palette renders nothing there anyway.
	let recentIds = $state<string[]>(
		untrack(() => {
			const key = recent ? (typeof recent === 'string' ? recent : RECENT_KEY) : null;
			return openProp === true && key ? readRecent(key) : [];
		})
	);
	// Recent ids that still name an item, newest first. Ids of commands that
	// have since gone are dropped rather than shown as blanks.
	const recentItems = $derived(
		recentIds
			.map((id) => items.find((it) => it.id === id))
			.filter((it): it is CommandItem => Boolean(it))
			.slice(0, recentLimit)
	);
	// Recents show only while the search is empty; typing searches everything.
	const showRecent = $derived(recentItems.length > 0 && query.trim() === '');

	// Reserve the icon column only when at least one item brings an icon, so
	// icon-less lists don't render a dead gap before every label.
	const hasIcons = $derived(items.some((it) => it.icon));

	// The list is as tall as the unfiltered items need (rows and group labels
	// have fixed heights), capped, and keeps that height while results filter,
	// so the panel never jumps as you type and a short list leaves no void.
	// Recents move rows into their own group, so they add one label.
	const listHeight = $derived.by(() => {
		const groups =
			new Set(items.map((it) => it.group ?? '')).size + (recentItems.length ? 1 : 0);
		return (
			LIST_PAD +
			groups * GROUP_LABEL +
			Math.max(0, groups - 1) * GROUP_GAP +
			items.length * ROW
		);
	});

	const fallbackGroup = $derived(t('results'));
	const recentLabel = $derived(t('recent'));
	const grouped = $derived.by(() => {
		const map = new Map<string, CommandItem[]>();
		// A recent command is listed once, at the top, not again in its group.
		const listed = new Set(showRecent ? recentItems : []);
		filtered.forEach((it) => {
			if (listed.has(it)) return;
			const g = it.group ?? fallbackGroup;
			const groupItems = map.get(g) ?? [];
			groupItems.push(it);
			map.set(g, groupItems);
		});
		const groups = Array.from(map.entries());
		return showRecent
			? ([[recentLabel, recentItems] as [string, CommandItem[]], ...groups])
			: groups;
	});

	// Grouping reorders the list, so the rendered order is not the filtered
	// order whenever two groups interleave. Everything that has to agree on
	// "which row" - the highlight, the ids, Enter, the scroll - reads this one
	// array, so they cannot drift apart.
	const rows = $derived(grouped.flatMap(([, list]) => list));

	const cursor = useRowCursor(
		() => rows,
		() => query
	);

	// The list is virtualized by hand: group labels and rows become one flat
	// list of fixed heights, and only the slice in view (plus a little
	// overscan) is drawn. Opening or typing over hundreds of commands then
	// renders a dozen rows, not all of them. `rows` stays whole, so the
	// cursor, Enter and the ids still see every result.
	const entries = $derived.by(() => {
		const out: Entry[] = [];
		let index = 0;
		let offset = LIST_PAD / 2;
		grouped.forEach(([group, list], groupIndex) => {
			const labelSize = GROUP_LABEL + (groupIndex > 0 ? GROUP_GAP : 0);
			out.push({
				kind: 'label',
				key: `group:${group}`,
				group,
				size: labelSize,
				start: offset
			});
			offset += labelSize;
			for (const item of list) {
				out.push({ kind: 'row', key: item.id, item, index: index++, size: ROW, start: offset });
				offset += ROW;
			}
		});
		return out;
	});
	const totalSize = $derived(
		entries.length
			? entries[entries.length - 1].start + entries[entries.length - 1].size + LIST_PAD / 2
			: LIST_PAD
	);
	// Entry index of each row, so the cursor can scroll its row into view.
	const rowEntry = $derived(
		entries.flatMap((entry, i) => (entry.kind === 'row' ? [i] : []))
	);

	const visibleHeight = $derived(Math.min(Math.max(listHeight, LIST_MIN), LIST_MAX));

	// The drawn slice: entries intersecting the viewport, plus overscan.
	const drawnWindow = $derived.by(() => {
		if (!entries.length) return { start: 0, end: 0 };
		const vh = listClientH > 0 ? listClientH : Math.min(visibleHeight, 352);
		const top = scrollTopState;
		const bottom = top + vh;
		// First entry whose end is past the viewport top.
		let lo = 0;
		let hi = entries.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (entries[mid].start + entries[mid].size > top) hi = mid;
			else lo = mid + 1;
		}
		const first = Math.min(lo, entries.length - 1);
		// Last entry whose start is before the viewport bottom.
		lo = 0;
		hi = entries.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (entries[mid].start < bottom) lo = mid + 1;
			else hi = mid;
		}
		const last = lo - 1;
		return {
			start: Math.max(0, first - 6),
			end: Math.min(entries.length, last + 7)
		};
	});
	const drawnEntries = $derived(entries.slice(drawnWindow.start, drawnWindow.end));
	// Rows drawn right now. The field names the active row only when it is
	// one of them, so the reference never points at a missing element.
	const drawnRows = $derived(
		new Set(
			drawnEntries.flatMap((entry) => (entry.kind === 'row' ? [entry.index] : []))
		)
	);

	// Opening starts a fresh session: empty query, highlight back at the top,
	// recents re-read. Tracked by transition so typing never re-runs it.
	let wasOpen = untrack(() => open);
	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			query = '';
			cursor.moveTo(null);
			const key = recentKey;
			if (key) recentIds = readRecent(key);
		}
		wasOpen = isOpen;
	});

	function select(it: CommandItem) {
		const key = recentKey;
		if (key) {
			const next = [it.id, ...readRecent(key).filter((id) => id !== it.id)].slice(
				0,
				recentLimit
			);
			writeRecent(key, next);
			recentIds = next;
		}
		it.onSelect();
		setOpen(false);
	}

	function clearRecent() {
		const key = recentKey;
		if (key) writeRecent(key, []);
		recentIds = [];
		// The button goes away with the recents; keep focus in the palette.
		inputEl?.focus();
	}

	$effect(() => {
		if (!open) return;
		const frame = requestAnimationFrame(() => inputEl?.focus());
		return () => cancelAnimationFrame(frame);
	});

	function onPanelKeyDown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			cursor.moveActive(1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			cursor.moveActive(-1);
		} else if (e.key === 'Enter') {
			if (e.isComposing || e.keyCode === 229) return;
			// Enter on a focused button (a row, Clear recent) presses that button.
			if (e.target !== inputEl) return;
			e.preventDefault();
			const it = rows[cursor.activeIndex];
			if (it) select(it);
		}
	}

	// Keep the cursor's row in view. Its row may not be drawn yet, so this
	// scrolls by offset rather than to an element. The first row also brings
	// its group label along, which is where a new query lands: the cursor
	// returns to it and `rowEntry` changes, so this runs for every query.
	$effect(() => {
		const active = cursor.activeIndex;
		const isOpen = open;
		void entries;
		void rows.length;
		const list = listEl;
		if (!list || !isOpen || rows.length === 0) return;
		if (active === 0) {
			list.scrollTop = 0;
			return;
		}
		const entryIdx = rowEntry[active];
		const entry = entryIdx !== undefined ? entries[entryIdx] : undefined;
		if (!entry) return;
		const vh = list.clientHeight || visibleHeight;
		if (entry.start < list.scrollTop) {
			list.scrollTop = Math.max(0, entry.start - LIST_PAD / 2);
		} else if (entry.start + entry.size > list.scrollTop + vh) {
			list.scrollTop = entry.start + entry.size - vh + LIST_PAD / 2;
		}
	});

	// The active row's tint glides between rows while arrowing, but never
	// flies across a list that just re-filtered (or just opened) under it:
	// a new query or a fresh open lands it instantly.
	const hlY = new Tween(0, { duration: HIGHLIGHT_MS, easing: easeOut });
	const hlH = new Tween(ROW, { duration: HIGHLIGHT_MS, easing: easeOut });
	let lastHlQuery = untrack(() => query);
	let hlWasOpen = false;
	$effect(() => {
		const active = cursor.activeIndex;
		const q = query;
		const isOpen = open;
		void entries;
		const fresh = q !== lastHlQuery || (isOpen && !hlWasOpen);
		lastHlQuery = q;
		hlWasOpen = isOpen;
		const entryIdx = rowEntry[active];
		const entry = entryIdx !== undefined ? entries[entryIdx] : undefined;
		if (!entry) return;
		const dur = fresh || reduce.current ? 0 : HIGHLIGHT_MS;
		void hlY.set(entry.start, { duration: dur, easing: easeOut });
		void hlH.set(entry.size, { duration: dur, easing: easeOut });
	});

	const hlVisible = $derived(
		presence.present && rows.length > 0 && drawnRows.has(cursor.activeIndex)
	);

	const panelStyle = $derived.by(() => {
		const p = panelProg.current;
		const y = reduce.current ? 0 : (1 - p) * -DROP_PX;
		return `opacity: ${p}; transform: translateY(${y}px); pointer-events: ${open ? 'auto' : 'none'};`;
	});
</script>

{#snippet nodeContent(value: string | Snippet)}
	{#if typeof value === 'string'}
		{value}
	{:else}
		{@render value()}
	{/if}
{/snippet}

{#if clientReady && presence.present}
	<!-- Portaled to <body> so ancestors with transforms, filters, or fixed
	     positioning can't trap the overlay in their stacking context, and
	     mounted only while open. The chrome is two fixed siblings rather than
	     one wrapper: the backdrop spans the viewport edges but carries the
	     scrim colour, and the layer positioning the panel is inset off every
	     edge. Both hang off the presence gate, so interaction releases in the
	     same commit that starts the exit rather than when it ends - `open` is
	     already false for those frames. -->
	<div use:portal class="pointer-events-none fixed inset-0 z-[100]">
		<button
			type="button"
			aria-label={t('close')}
			inert={!open}
			style="pointer-events: {open ? 'auto' : 'none'}; opacity: {backdropProg.current};"
			onclick={() => setOpen(false)}
			class="fixed inset-0 z-[100] bg-black/25 dark:bg-black/50"
		></button>

		<div
			inert={!open}
			class="pointer-events-none fixed inset-x-4 bottom-4 top-[18vh] z-[100] flex items-start justify-center"
		>
			<div
				bind:this={panelEl}
				tabindex={-1}
				role="dialog"
				aria-modal="true"
				aria-label={t('dialog')}
				onkeydown={onPanelKeyDown}
				style={panelStyle}
				class={cn(
					'pointer-events-auto flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-[0_16px_48px_-12px_rgb(0_0_0/0.25)] outline-none',
					className
				)}
			>
				<div class="flex items-center gap-3 border-b border-border px-4">
					<Search aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
					<input
						bind:this={inputEl}
						value={query}
						oninput={(event) => {
							query = event.currentTarget.value;
						}}
						placeholder={placeholder}
						role="combobox"
						aria-expanded="true"
						aria-controls={`${uid}-list`}
						aria-activedescendant={drawnRows.has(cursor.activeIndex)
							? `${uid}-opt-${cursor.activeIndex}`
							: undefined}
						aria-autocomplete="list"
						class={cn(
							'h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground',
							// The palette focuses this field the moment it opens, and iOS
							// zooms the page in on a focused field under 16px: the fixed
							// overlay is magnified off-center - clipped leading edge, half
							// an icon column - and the zoom outlives the palette. 16px on
							// touch keeps the page at scale 1; pointer devices keep 14px.
							canTouch.current && 'text-base'
						)}
					/>
				</div>
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -- listbox scrolls, it does not act -->
				<div
					bind:this={listEl}
					bind:clientHeight={listClientH}
					id={`${uid}-list`}
					role="listbox"
					aria-label={t('list')}
					onscroll={(event) => {
						scrollTopState = event.currentTarget.scrollTop;
					}}
					style="height: min({visibleHeight}px, 55vh);"
					class="overflow-y-auto overscroll-contain px-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
				>
					{#if rows.length === 0}
						<div
							class="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
						>
							<span
								aria-hidden="true"
								class="flex size-10 items-center justify-center rounded-full border border-border"
							>
								<Search class="size-4" />
							</span>
							{emptyMessage}
						</div>
					{:else}
						<div class="relative w-full" style="height: {totalSize}px;">
							{#if hlVisible}
								<span
									aria-hidden="true"
									class="absolute top-0 left-0 z-0 w-full rounded-lg bg-foreground/[0.06]"
									style="transform: translateY({hlY.current}px); height: {hlH.current}px;"
								></span>
							{/if}
							{#each drawnEntries as entry (entry.key)}
								{#if entry.kind === 'label'}
									<div
										aria-hidden="true"
										style="height: {entry.size}px; transform: translateY({entry.start}px);"
										class="absolute top-0 left-0 flex w-full items-end px-3 pb-1 text-xs font-medium text-muted-foreground"
									>
										{entry.group}
									</div>
								{:else}
									{@const it = entry.item}
									{@const idx = entry.index}
									{@const isActive = idx === cursor.activeIndex}
									{@const Icon = it.icon}
									<button
										type="button"
										id={`${uid}-opt-${idx}`}
										role="option"
										aria-selected={isActive}
										aria-setsize={rows.length}
										aria-posinset={idx + 1}
										data-index={idx}
										style="height: {entry.size}px; transform: translateY({entry.start}px);"
										onmouseenter={() => cursor.moveTo(it.id)}
										onclick={() => select(it)}
										class={cn(
											'absolute top-0 left-0 isolate flex w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors duration-150',
											isActive ? 'text-foreground' : 'text-muted-foreground'
										)}
									>
										{#if Icon}
											<Icon class="relative z-10 size-4 shrink-0" />
										{:else if hasIcons}
											<span class="relative z-10 size-4 shrink-0"></span>
										{/if}
										<span class="relative z-10 flex-1 truncate">{it.label}</span>
										{#if it.badge}
											<span class="relative z-10 shrink-0">
												{@render nodeContent(it.badge)}
											</span>
										{/if}
										{#if it.hint}
											<kbd class={cn(KEY, 'relative z-10 shrink-0 bg-background')}>
												{it.hint}
											</kbd>
										{/if}
									</button>
								{/if}
							{/each}
						</div>
					{/if}
				</div>
				<!-- Key hints for keyboards, and Clear recent. The button sits
				     here rather than in the list, which may only hold options.
				     It stays while you type, so the footer never comes and
				     goes under a touch keyboard. -->
				{#if !(canTouch.current && recentItems.length === 0)}
					<div
						class="flex h-10 shrink-0 items-center gap-4 border-t border-border px-4 text-xs text-muted-foreground"
					>
						{#if !canTouch.current}
							<span aria-hidden="true" class="inline-flex items-center gap-1.5">
								<kbd class={KEY}>↑</kbd>
								<kbd class={KEY}>↓</kbd>
								{t('navigate')}
							</span>
							<span aria-hidden="true" class="inline-flex items-center gap-1.5">
								<kbd class={KEY}>↵</kbd>
								{t('select')}
							</span>
						{/if}
						<span class="ml-auto inline-flex items-center gap-4">
							{#if recentItems.length}
								<button
									type="button"
									onclick={clearRecent}
									class="-mx-2 rounded-full px-2 py-1 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
								>
									{t('clearRecent')}
								</button>
							{/if}
							{#if !canTouch.current}
								<span aria-hidden="true" class="inline-flex items-center gap-1.5">
									<kbd class={KEY}>Esc</kbd>
									{t('dismiss')}
								</span>
							{/if}
						</span>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}
