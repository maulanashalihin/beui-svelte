<script lang="ts" module>
	import type { ComponentType, SvelteComponent } from 'svelte';

	/** A Lucide icon component. `lucide-svelte` icons are class components, so
	 * the field is typed through `ComponentType` with just a `class` prop. */
	export type MorphingSearchItemIcon = ComponentType<
		SvelteComponent<{ class?: string }>
	>;

	export type MorphingSearchItem = {
		/** Unique key for the result row. */
		id: string;
		/** Main text of the result row, matched by the search. */
		title: string;
		/** Smaller text under the title, also matched by the search. */
		description?: string;
		/** Extra words the search matches that are not shown. */
		keywords?: string[];
		/** Lucide icon component shown before the title. Omitted when not set. */
		icon?: MorphingSearchItemIcon;
		/** Called when this result is chosen, before the search's `onSelect`. */
		onSelect?: () => void;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const morphingSearchMessages = {
		placeholder: 'Search',
		empty: 'No results found.',
		close: 'Close search',
		dialog: 'Search',
		results: 'Search results'
	};

	export type MorphingSearchMessages = typeof morphingSearchMessages;

	export interface MorphingSearchProps {
		/** Searchable items, matched on title, description and keywords. */
		items: MorphingSearchItem[];
		/** Input placeholder and accessible name. Default: "Search" */
		placeholder?: string;
		/** Opens the search when this key is pressed outside a text field. Default: "f" */
		shortcut?: string;
		/** Render the closed trigger as a compact search icon. */
		iconOnly?: boolean;
		/** Text shown when no item matches the query. Default: "No results found." */
		emptyMessage?: string;
		/** Whether the search panel is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the panel starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Called with the query text as the user types. */
		onQueryChange?: (query: string) => void;
		/** Called with the chosen item after its own `onSelect`, then the panel closes. */
		onSelect?: (item: MorphingSearchItem) => void;
		/** Override any built-in string. */
		labels?: Partial<MorphingSearchMessages>;
		/** Classes merged onto the closed trigger wrapper. */
		class?: string;
	}

	type AnchorRect = {
		top: number;
		left: number;
		width: number;
	};

	function isEditableTarget(target: EventTarget | null) {
		if (!(target instanceof HTMLElement)) return false;
		return (
			target.isContentEditable ||
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement
		);
	}

	// The morph spring (0.58s / 0.22 bounce) converted to Svelte's per-frame
	// model: ω = 2π/0.58, ζ ≈ 0.43, k = (ω/60)², c = 2ζ(ω/60).
	const SEARCH_MORPH = { stiffness: 0.0326, damping: 0.157 };
	// The clip unfolds on the same progressive tween as Morph Popover's
	// (0.32s ease-out) so the content never snaps ahead of the shell.
	const SEARCH_CLIP_MS = 320;
</script>

<script lang="ts">
	import { Search } from 'lucide-svelte';
	import { onMount, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { easeOut } from '../../easing';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';

	let {
		items,
		placeholder: placeholderProp,
		shortcut = 'f',
		iconOnly = false,
		emptyMessage: emptyMessageProp,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		onQueryChange,
		onSelect,
		labels,
		class: className
	}: MorphingSearchProps = $props();

	const t = useMessages('morphingSearch', morphingSearchMessages, () => labels);
	const placeholder = $derived(placeholderProp ?? t('placeholder'));
	const emptyMessage = $derived(emptyMessageProp ?? t('empty'));

	let internalOpen = $state(untrack(() => defaultOpen));
	const controlled = $derived(openProp !== undefined);
	const open = $derived(controlled ? (openProp ?? false) : internalOpen);

	function setOpen(next: boolean) {
		if (!controlled) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const presence = usePresence(
		() => open,
		() => 900
	);

	let query = $state('');
	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});
	let anchorRect = $state<AnchorRect>({ top: 16, left: 16, width: 288 });
	const reduce = useReducedMotion();
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));

	let anchorEl = $state<HTMLDivElement | null>(null);
	let dialogEl = $state<HTMLDivElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);

	const measureAnchor = () => {
		const rect = anchorEl?.getBoundingClientRect();
		if (!rect || rect.width === 0) return;
		const next = { top: rect.top, left: rect.left, width: rect.width };
		if (
			next.top !== anchorRect.top ||
			next.left !== anchorRect.left ||
			next.width !== anchorRect.width
		) {
			anchorRect = next;
		}
	};

	function openSearch() {
		measureAnchor();
		setOpen(true);
	}

	const filteredItems = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		if (!needle) return items;
		return items.filter((item) =>
			[item.title, item.description ?? '', ...(item.keywords ?? [])]
				.join(' ')
				.toLowerCase()
				.includes(needle)
		);
	});

	const cursor = useRowCursor(
		() => filteredItems,
		() => query
	);
	const activeIndex = $derived(cursor.activeIndex);

	const updateQuery = (next: string) => {
		query = next;
		onQueryChange?.(next);
	};

	const closeSearch = () => {
		updateQuery('');
		setOpen(false);
	};

	// The background stays scroll-locked from open until the morph back into
	// the trigger has played out (React's wheel/touch guard, kept for the
	// exit's duration by the presence gate).
	useScrollLock(() => presence.present);

	// Modal dialog: Tab stays inside, Escape closes (innermost layer only),
	// and focus returns to whatever opened the search.
	useFocusTrap(
		() => open,
		() => dialogEl,
		{ onEscape: closeSearch }
	);

	$effect(() => {
		const anchor = anchorEl;
		measureAnchor();
		if (!anchor) return;
		const observer =
			typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureAnchor) : null;
		observer?.observe(anchor);
		window.addEventListener('resize', measureAnchor);
		document.addEventListener('scroll', measureAnchor, true);
		window.visualViewport?.addEventListener('resize', measureAnchor);
		window.visualViewport?.addEventListener('scroll', measureAnchor);
		return () => {
			observer?.disconnect();
			window.removeEventListener('resize', measureAnchor);
			document.removeEventListener('scroll', measureAnchor, true);
			window.visualViewport?.removeEventListener('resize', measureAnchor);
			window.visualViewport?.removeEventListener('scroll', measureAnchor);
		};
	});

	$effect(() => {
		const key = shortcut;
		const handleShortcut = (event: KeyboardEvent) => {
			if (
				!untrack(() => open) &&
				key &&
				event.key.toLowerCase() === key.toLowerCase() &&
				!event.repeat &&
				!event.metaKey &&
				!event.ctrlKey &&
				!event.altKey &&
				!event.shiftKey &&
				!isEditableTarget(event.target)
			) {
				event.preventDefault();
				openSearch();
			}
		};
		window.addEventListener('keydown', handleShortcut);
		return () => window.removeEventListener('keydown', handleShortcut);
	});

	// Opening starts a fresh session: empty query, highlight back at the top.
	// Tracked by transition so typing never re-runs it.
	let wasOpen = untrack(() => open);
	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			query = '';
			onQueryChange?.('');
			cursor.moveTo(null);
		}
		wasOpen = isOpen;
	});

	$effect(() => {
		const idx = activeIndex;
		void open;
		const list = listEl;
		if (!list || !untrack(() => open) || filteredItems.length === 0) return;
		list
			.querySelector<HTMLElement>(`[data-index="${idx}"]`)
			?.scrollIntoView({ block: 'nearest' });
	});

	const selectItem = (item: MorphingSearchItem) => {
		item.onSelect?.();
		onSelect?.(item);
		closeSearch();
	};

	function handleDialogKeyDown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			cursor.moveActive(1);
			return;
		}
		if (event.key === 'ArrowUp') {
			event.preventDefault();
			cursor.moveActive(-1);
			return;
		}
		if (event.key === 'Enter') {
			if (event.isComposing || event.keyCode === 229) return;
			event.preventDefault();
			const item = filteredItems[activeIndex];
			if (item) selectItem(item);
		}
		// Tab cycling and Escape are the focus trap's job.
	}

	const listboxId = `${uid}-results`;
	const panelWidth = $derived(
		clientReady
			? Math.max(
					anchorRect.width,
					Math.min(448, window.innerWidth - anchorRect.left - 16)
				)
			: anchorRect.width
	);
	const resultsHeight = $derived(
		clientReady
			? Math.max(96, Math.min(288, window.innerHeight - anchorRect.top - 80))
			: 288
	);

	// The shell: one surface growing from the trigger's box to the panel's on
	// the morph spring, and back the same way on close.
	const shellW = new Spring(untrack(() => anchorRect.width), { ...SEARCH_MORPH });
	const shellH = new Spring(48, { ...SEARCH_MORPH });
	$effect(() => {
		const isOpen = open;
		const w = isOpen ? panelWidth : anchorRect.width;
		const h = isOpen ? 48 + resultsHeight : 48;
		if (reduce.current) {
			void shellW.set(w, { instant: true });
			void shellH.set(h, { instant: true });
			return;
		}
		shellW.target = w;
		shellH.target = h;
	});

	// The content unfolds by clip on a fixed ease-out tween while its opacity
	// rides the morph spring, so neither snaps ahead of the other.
	const clipProg = new Tween(untrack(() => (open ? 1 : 0)), {
		duration: SEARCH_CLIP_MS,
		easing: easeOut
	});
	const opacitySpring = new Spring(untrack(() => (open ? 1 : 0)), { ...SEARCH_MORPH });
	$effect(() => {
		const isOpen = open;
		void clipProg.set(isOpen ? 1 : 0, {
			duration: reduce.current ? 0 : SEARCH_CLIP_MS,
			easing: easeOut
		});
		if (reduce.current) void opacitySpring.set(isOpen ? 1 : 0, { instant: true });
		else opacitySpring.target = isOpen ? 1 : 0;
	});

	const clipPath = $derived.by(() => {
		const p = Math.min(1, Math.max(0, clipProg.current));
		const right = (1 - p) * Math.max(0, panelWidth - anchorRect.width);
		const bottom = (1 - p) * resultsHeight;
		const radius = 24 + (16 - 24) * p;
		return `inset(0px ${right}px ${bottom}px 0px round ${radius}px)`;
	});
	const contentOpacity = $derived(
		Math.min(1, Math.max(0, opacitySpring.current))
	);

	// The results list settles in after the shell, and leaves a beat after the
	// clip starts closing.
	const listProg = new Tween(untrack(() => (open ? 1 : 0)), {
		duration: 160,
		easing: easeOut
	});
	$effect(() => {
		const isOpen = open;
		if (reduce.current) {
			void listProg.set(isOpen ? 1 : 0, { duration: 0 });
			return;
		}
		if (isOpen) void listProg.set(1, { duration: 160, easing: easeOut });
		else void listProg.set(0, { duration: 160, delay: 180, easing: easeOut });
	});

	// The trigger's label fades out just after opening starts, and back in
	// just after the shell has shrunk onto it.
	const labelProg = new Tween(untrack(() => (open ? 0 : 1)), {
		duration: 100,
		easing: easeOut
	});
	$effect(() => {
		const isOpen = open;
		void labelProg.set(isOpen ? 0 : 1, {
			duration: reduce.current ? 0 : 100,
			delay: reduce.current ? 0 : isOpen ? 100 : 120,
			easing: easeOut
		});
	});

	// The active row's pill glides on the layout spring.
	const hlY = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const hlH = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		const idx = activeIndex;
		void filteredItems;
		void open;
		const list = listEl;
		if (!list) return;
		const row = list.querySelector<HTMLElement>(`[data-index="${idx}"]`);
		if (!row) return;
		if (reduce.current) {
			void hlY.set(row.offsetTop, { instant: true });
			void hlH.set(row.offsetHeight, { instant: true });
			return;
		}
		hlY.target = row.offsetTop;
		hlH.target = row.offsetHeight;
	});
</script>

<div
	bind:this={anchorEl}
	class={cn('relative', iconOnly ? 'size-12' : 'h-12 w-72 max-w-full', className)}
>
	{#if !open}
		<button
			type="button"
			aria-haspopup="dialog"
			aria-expanded="false"
			aria-label={placeholder}
			onclick={openSearch}
			style="box-shadow: inset 0 0 0 1px var(--search-trigger-stroke);"
			class={cn(
				'flex size-full items-center rounded-full bg-background/60 text-left backdrop-blur-md outline-none [--search-trigger-stroke:var(--color-border)] hover:[--search-trigger-stroke:var(--color-border-strong)] focus-visible:ring-2 focus-visible:ring-ring',
				iconOnly ? 'cursor-pointer justify-center' : 'cursor-text px-3.5'
			)}
		></button>
	{/if}
	<div
		aria-hidden="true"
		style="opacity: {labelProg.current};"
		class={cn(
			'pointer-events-none absolute inset-0 flex items-center',
			presence.present && 'z-[60]',
			iconOnly ? 'justify-center' : 'gap-2.5 px-3.5'
		)}
	>
		<Search class="size-4 shrink-0 text-muted-foreground" />
		{#if !iconOnly}
			<span class="min-w-0 flex-1 truncate text-sm text-muted-foreground">
				{placeholder}
			</span>
			{#if shortcut}
				<kbd
					class="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md border border-border px-2 text-xs text-muted-foreground"
				>
					{shortcut.toUpperCase()}
				</kbd>
			{/if}
		{/if}
	</div>
</div>

{#if clientReady}
	<!-- Neither grouping layer carries a box: they only hold `inert`/`aria-hidden`,
	     the z-index and the presence key, and every child below is `fixed` and
	     resolves against the viewport itself. The click catcher spans the viewport
	     edges but has no children and filters nothing, so it is not a sampling
	     layer either. -->
	<div
		use:portal
		aria-hidden={!open}
		inert={!open}
		class="pointer-events-none fixed left-0 top-0 z-50 size-0"
	>
		{#if presence.present}
			<button
				type="button"
				aria-label={t('close')}
				class="pointer-events-auto fixed inset-0 cursor-default bg-transparent"
				onclick={closeSearch}
			></button>

			<div
				aria-hidden="true"
				class="pointer-events-none fixed z-10 rounded-2xl bg-background/90 backdrop-blur-xl"
				style="top: {anchorRect.top}px; left: {anchorRect.left}px; width: {shellW.current}px; height: {shellH.current}px; box-shadow: inset 0 0 0 1px var(--color-border);"
			></div>

			<div
				bind:this={dialogEl}
				tabindex={-1}
				role="dialog"
				aria-modal="true"
				aria-label={t('dialog')}
				onkeydown={handleDialogKeyDown}
				class="pointer-events-auto fixed z-20 overflow-hidden rounded-2xl"
				style="top: {anchorRect.top}px; left: {anchorRect.left}px; width: {panelWidth}px; opacity: {contentOpacity}; clip-path: {clipPath};"
			>
				<div
					class={cn(
						'flex h-12 items-center gap-2.5 border-b border-border',
						iconOnly ? 'px-4' : 'px-3.5'
					)}
				>
					<span class="shrink-0">
						<Search class="size-4 text-muted-foreground" />
					</span>
					<div class="flex h-10 min-w-0 flex-1 items-center">
						<input
							value={query}
							oninput={(event) => updateQuery(event.currentTarget.value)}
							role="combobox"
							aria-label={placeholder}
							aria-expanded="true"
							aria-controls={listboxId}
							aria-autocomplete="list"
							aria-activedescendant={filteredItems.length > 0
								? `${uid}-option-${activeIndex}`
								: undefined}
							placeholder={placeholder}
							class="size-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
						/>
					</div>
					<kbd
						class="flex h-7 shrink-0 items-center rounded-md border border-border px-2 text-xs text-muted-foreground"
					>
						Esc
					</kbd>
				</div>

				<div
					bind:this={listEl}
					id={listboxId}
					role="listbox"
					aria-label={t('results')}
					style="max-height: {resultsHeight}px; opacity: {listProg.current}; transform: translateY({(1 - listProg.current) * 6}px);"
					class="relative overscroll-contain overflow-y-auto p-2"
				>
					{#if filteredItems.length > 0}
						<span
							aria-hidden="true"
							class="absolute left-2 right-2 top-0 rounded-full bg-foreground/5"
							style="transform: translateY({hlY.current}px); height: {hlH.current}px;"
						></span>
						{#each filteredItems as item, index (item.id)}
							{@const isActive = index === activeIndex}
							{@const Icon = item.icon}
							<button
								id={`${uid}-option-${index}`}
								type="button"
								role="option"
								aria-selected={isActive}
								data-index={index}
								onmousemove={() => {
									if (!isActive) cursor.moveTo(item.id);
								}}
								onfocus={() => cursor.moveTo(item.id)}
								onclick={() => selectItem(item)}
								class="relative flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
							>
								{#if Icon}
									<Icon class="relative size-4 shrink-0 text-muted-foreground" />
								{/if}
								<span class="relative min-w-0">
									<span
										class="block truncate text-sm font-medium text-foreground"
									>
										{item.title}
									</span>
									{#if item.description}
										<span class="block truncate text-xs text-muted-foreground">
											{item.description}
										</span>
									{/if}
								</span>
							</button>
						{/each}
					{:else}
						<p class="px-3 py-8 text-center text-sm text-muted-foreground">
							{emptyMessage}
						</p>
					{/if}
				</div>
			</div>
		{/if}
	</div>
{/if}
