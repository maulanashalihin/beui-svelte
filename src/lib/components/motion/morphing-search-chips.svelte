<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TransitionConfig } from 'svelte/transition';
	import { easeOut as easeOutTransition } from '../../easing';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const morphingSearchChipsMessages = {
		placeholder: 'Search',
		label: 'Search',
		suggestions: 'Suggestions',
		recent: 'Recent',
		recentSearches: 'Recent searches',
		clear: 'Clear',
		searching: 'Searching…',
		removeFilter: 'Remove filter {term}',
		hint: 'Enter adds a filter. Backspace at the start of the field selects the last filter, and again removes it. Delete removes the highlighted recent search.',
		filterLimit: 'Up to {max} filters',
		filterAdded: 'Added filter {term}',
		filterRemoved: 'Removed filter {term}',
		recentRemoved: 'Removed {term} from recent searches',
		recentsCleared: 'Cleared recent searches',
		filterMarked: '{term} selected. Press Backspace again to remove it.'
	};

	export type MorphingSearchChipsMessages = typeof morphingSearchChipsMessages;

	export interface MorphingSearchChipsProps {
		/** Active filters shown as chips inside the bar (`bind:chips`). */
		chips?: string[];
		/** The initial chips when uncontrolled. Default: [] */
		defaultChips?: string[];
		/** Called with the full list when a chip is added or removed. */
		onChipsChange?: (chips: string[]) => void;
		/** Text in the field (`bind:query`). */
		query?: string;
		/** The initial field text when uncontrolled. Default: "" */
		defaultQuery?: string;
		/** Called with the new text when the field changes. */
		onQueryChange?: (query: string) => void;
		/** Recent searches, newest first (`bind:recents`). */
		recents?: string[];
		/** The initial recent searches when uncontrolled. Default: [] */
		defaultRecents?: string[];
		/** Called with the full list when a recent search is added or removed. */
		onRecentsChange?: (recents: string[]) => void;
		/** Persist uncontrolled recents in localStorage under this key. */
		storageKey?: string;
		/** How many recent searches to keep. Default 5. */
		maxRecents?: number;
		/** Terms offered while typing. */
		suggestions?: string[];
		/**
		 * How suggestions match the query. Default: case-insensitive substring.
		 * Pass `false` when `suggestions` already arrive filtered, e.g. from a server.
		 */
		filter?: ((term: string, query: string) => boolean) | false;
		/** How many matches to list under the typed query. Default 6. */
		maxSuggestions?: number;
		/** Suggestions are being fetched. */
		loading?: boolean;
		/** Most chips allowed at once. */
		maxChips?: number;
		/** Clean a term before it becomes a chip; return null to reject it. */
		normalize?: (term: string) => string | null;
		/** Shown when the field is empty and there are no recent searches. */
		emptyState?: Snippet;
		/** Which way the surface grows. "auto" grows up unless there is no room. Default "top". */
		side?: 'top' | 'bottom' | 'auto';
		/** Whether the suggestions panel is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the panel starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Dims the bar and blocks typing, chip removal and the panel. Default: false */
		disabled?: boolean;
		/** Submit each chip with a form under this name. */
		name?: string;
		/** Hint text in the empty field. Default: "Search" */
		placeholder?: string;
		/** Accessible name for the search field. */
		label?: string;
		/** Trailing controls inside the bar, such as filter buttons. */
		actions?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<MorphingSearchChipsMessages>;
	}

	type Row = { id: string; label: string; kind: 'query' | 'recent' | 'suggestion' };
	type Side = 'top' | 'bottom';

	const sameTerm = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
	const contains = (term: string, query: string) =>
		term.toLowerCase().includes(query.toLowerCase());

	// The panel's glass grows out of the bar on a spring with a little give: the
	// shared tokens are critically damped, and this one is meant to land with a
	// soft overshoot, so it stays local. It folds back faster than it grew.
	// Svelte springs take no `mass`: stiffness/damping are divided by it (see
	// `ease.ts`). React: enter 380/28/0.8, exit 520/40/0.6.
	const MORPH_ENTER = { stiffness: 380 / 0.8, damping: 28 / 0.8 };
	const MORPH_EXIT = { stiffness: 520 / 0.6, damping: 40 / 0.6 };
	// The pill the panel starts from and returns to: centred, and tucked halfway
	// behind the bar (across the 8px gap) so it emerges from the bar's edge.
	const SEED = { width: 112, height: 40 };
	const SEED_TUCK = 28;
	// Glass: a thin tint of the page colour over a saturated blur, a hairline edge,
	// a top highlight and a soft drop. Written inline so the install carries it
	// without the site's stylesheet.
	const GLASS =
		'border border-foreground/[0.08] bg-background/55 backdrop-blur-[20px] backdrop-saturate-[1.6] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06),0_24px_60px_-24px_rgb(0_0_0/0.45)]';
	// Half the 56px bar: a pill, and the panel shares its corners.
	const SURFACE_RADIUS = 28;
	// Room the panel wants above the bar before "auto" sends it below instead.
	const PANEL_ROOM = 320;

	// Chips arrive on a soft spring with a touch of blur and leave on a short
	// tween, faster than they came (React's enter/exit variants). Svelte has no
	// per-element spring transition with popLayout, so the spring is carried by
	// an ease-out tween of a similar settle; layers below note the divergence.
	function chipIn(_node: Element, params: { reduce: boolean }): TransitionConfig {
		return {
			duration: params.reduce ? 120 : 200,
			easing: easeOutTransition,
			css: (t) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: scale(${0.6 + 0.4 * t}); filter: blur(${(1 - t) * 4}px);`
		};
	}

	function chipOut(_node: Element, params: { reduce: boolean }): TransitionConfig {
		return {
			duration: params.reduce ? 100 : 160,
			easing: easeOutTransition,
			css: (t) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: scale(${0.6 + 0.4 * t}); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { Clock, LoaderCircle, Search, X } from 'lucide-svelte';
	import { flip } from 'svelte/animate';
	import { onMount, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useOnOpen } from '../../hooks/use-on-open.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';

	let {
		chips: chipsProp = $bindable(),
		defaultChips = [],
		onChipsChange,
		query: queryProp = $bindable(),
		defaultQuery = '',
		onQueryChange,
		recents: recentsProp = $bindable(),
		defaultRecents = [],
		onRecentsChange,
		storageKey,
		maxRecents = 5,
		suggestions = [],
		filter,
		maxSuggestions = 6,
		loading = false,
		maxChips,
		normalize,
		emptyState,
		side = 'top',
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		disabled = false,
		name,
		placeholder: placeholderProp,
		label: labelProp,
		actions,
		class: className,
		labels
	}: MorphingSearchChipsProps = $props();

	const t = useMessages('morphingSearchChips', morphingSearchChipsMessages, () => labels);
	const placeholder = $derived(placeholderProp ?? t('placeholder'));
	const label = $derived(labelProp ?? t('label'));
	const reduce = useReducedMotion();
	const uid = untrack(() => `beui-morphing-search-chips-${Math.random().toString(36).slice(2, 10)}`);
	const listId = `${uid}-list`;
	const hintId = `${uid}-hint`;
	const optionId = (index: number) => `${uid}-option-${index}`;

	let internalChips = $state<string[]>(untrack(() => defaultChips));
	let internalQuery = $state(untrack(() => defaultQuery));
	let internalRecents = $state<string[]>(untrack(() => defaultRecents));
	let internalOpen = $state(untrack(() => defaultOpen));

	const chips = $derived(chipsProp === undefined ? internalChips : chipsProp);
	const query = $derived(queryProp === undefined ? internalQuery : queryProp);
	const recents = $derived(recentsProp === undefined ? internalRecents : recentsProp);
	const openRaw = $derived(openProp === undefined ? internalOpen : openProp);
	const open = $derived(openRaw && !disabled);

	function setChipsValue(next: string[]) {
		if (chipsProp === undefined) internalChips = next;
		else chipsProp = next;
		onChipsChange?.(next);
	}

	function setQueryValue(next: string) {
		if (queryProp === undefined) internalQuery = next;
		else queryProp = next;
		onQueryChange?.(next);
	}

	function setRecentsValue(next: string[]) {
		if (recentsProp === undefined) internalRecents = next;
		else recentsProp = next;
		onRecentsChange?.(next);
	}

	function setOpenValue(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	let announcement = $state({ text: '', count: 0 });
	let markedChip = $state<string | null>(null);
	let placed = $state<Side>(untrack(() => (side === 'bottom' ? 'bottom' : 'top')));
	let rtl = $state(false);
	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});

	let rootEl = $state<HTMLDivElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);
	let barEl = $state<HTMLDivElement | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let chipsEl = $state<HTMLDivElement | null>(null);
	let contentEl = $state<HTMLDivElement | null>(null);
	let rowsWrapEl = $state<HTMLDivElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);

	type AnchorRect = { top: number; left: number; width: number; height: number };
	let anchorRect = $state<AnchorRect>({ top: 0, left: 0, width: 0, height: 0 });

	const measureAnchor = () => {
		const rect = rootEl?.getBoundingClientRect();
		if (!rect || rect.width === 0) return;
		const next: AnchorRect = {
			top: rect.top,
			left: rect.left,
			width: rect.width,
			height: rect.height
		};
		if (
			next.top !== anchorRect.top ||
			next.left !== anchorRect.left ||
			next.width !== anchorRect.width ||
			next.height !== anchorRect.height
		) {
			anchorRect = next;
		}
	};

	$effect(() => {
		const el = rootEl;
		measureAnchor();
		if (!el) return;
		const observer =
			typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureAnchor) : null;
		observer?.observe(el);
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

	// The same message twice is still news; the count makes each one a change.
	const announce = (text: string) => {
		announcement = { text, count: announcement.count + 1 };
	};

	// A chip the keyboard has marked for removal, held by identity. Cleared rather
	// than ignored once it leaves, so the same term added back is not born marked.
	const marked = $derived(
		markedChip !== null && chips.includes(markedChip) ? markedChip : null
	);
	$effect(() => {
		if (markedChip !== null && !chips.includes(markedChip)) markedChip = null;
	});

	// The glass grows toward the measured size of the panel's content.
	let panelSize = $state({ width: 0, height: 0 });
	$effect(() => {
		const node = contentEl;
		if (!node) return;
		const read = () => {
			panelSize = { width: node.offsetWidth, height: node.offsetHeight };
		};
		read();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(read);
		observer.observe(node);
		return () => observer.disconnect();
	});

	// Direction decides which way chips unroll and which arrow walks back into them.
	let rtlMeasured = false;
	$effect(() => {
		const el = rootEl;
		if (!el || rtlMeasured) return;
		rtlMeasured = true;
		rtl = getComputedStyle(el).direction === 'rtl';
	});

	// Recents persist only when the component owns them.
	const persistKey = $derived(
		storageKey !== undefined && recentsProp === undefined ? storageKey : null
	);
	$effect(() => {
		const key = persistKey;
		const max = maxRecents;
		if (!key) return;
		untrack(() => {
			try {
				const stored = JSON.parse(window.localStorage.getItem(key) ?? 'null');
				if (Array.isArray(stored)) {
					internalRecents = stored
						.filter((term): term is string => typeof term === 'string')
						.slice(0, max);
				}
			} catch {
				// Storage can be blocked or hold something else; recents simply start empty.
			}
		});
	});

	const setRecents = (next: string[]) => {
		setRecentsValue(next);
		const key = persistKey;
		if (!key) return;
		try {
			window.localStorage.setItem(key, JSON.stringify(next));
		} catch {
			// A full or blocked store keeps this session's recents in memory only.
		}
	};

	const trimmed = $derived(query.trim());
	const rows = $derived.by<Row[]>(() => {
		if (!trimmed) {
			return recents.map((term) => ({ id: `recent:${term}`, label: term, kind: 'recent' as const }));
		}
		const seen = new Set([trimmed.toLowerCase(), ...chips.map((chip) => chip.toLowerCase())]);
		const matches: Row[] = [];
		const pools = [
			['recent', recents, contains],
			['suggestion', suggestions, filter === false ? () => true : (filter ?? contains)]
		] as const;
		for (const [kind, pool, matchFn] of pools) {
			for (const term of pool) {
				const key = term.toLowerCase();
				if (seen.has(key) || !matchFn(term, trimmed)) continue;
				seen.add(key);
				matches.push({ id: `${kind}:${term}`, label: term, kind });
			}
		}
		return [
			{ id: `query:${trimmed}`, label: trimmed, kind: 'query' as const },
			...matches.slice(0, maxSuggestions)
		];
	});

	const cursor = useRowCursor(
		() => rows,
		() => trimmed
	);
	const activeIndex = $derived(cursor.activeIndex);
	const active = $derived(rows[activeIndex]);
	const showList = $derived(rows.length > 0);
	// Nothing to say means nothing to grow for: the bar still widens on focus.
	const hasPanel = $derived(showList || loading || (!trimmed && emptyState !== undefined));
	const panelOpen = $derived(open && hasPanel);

	// A fresh session each time the panel opens: the highlight starts at the top.
	useOnOpen(
		() => open,
		() =>
			untrack(() => {
				cursor.moveTo(null);
			})
	);

	// The tallest the panel has been since it opened. Typing can grow the card but
	// never shrink it; each new session starts from its own content again.
	let panelFloor = $state(0);
	useOnOpen(
		() => panelOpen,
		() =>
			untrack(() => {
				panelFloor = 0;
			})
	);
	$effect(() => {
		const node = rowsWrapEl;
		if (!node) return;
		// The wrapper's p-2 adds 16px around the rows.
		const read = () => {
			const next = node.offsetHeight + 16;
			untrack(() => {
				if (next > panelFloor) panelFloor = next;
			});
		};
		read();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(read);
		observer.observe(node);
		return () => observer.disconnect();
	});

	// "auto" picks a side as the panel opens and keeps it until it closes.
	$effect(() => {
		if (!panelOpen) return;
		const currentSide = side;
		if (currentSide !== 'auto') {
			placed = currentSide;
			return;
		}
		const rect = rootEl?.getBoundingClientRect();
		if (!rect) return;
		const above = rect.top;
		const belowSpace = window.innerHeight - rect.bottom;
		placed = above < PANEL_ROOM && belowSpace > above ? 'bottom' : 'top';
	});

	const below = $derived(placed === 'bottom');

	// Arrow keys can walk past the visible rows of a capped list.
	const activeOptionId = $derived(panelOpen && showList ? optionId(activeIndex) : undefined);
	$effect(() => {
		const targetId = activeOptionId;
		void listEl;
		if (!targetId) return;
		document.getElementById(targetId)?.scrollIntoView({ block: 'nearest' });
	});

	const closePanel = () => setOpenValue(false);
	useDismiss({
		open: () => open,
		onDismiss: (reason) => {
			if (reason === 'focus') markedChip = null;
			closePanel();
		},
		isInside: (target) =>
			Boolean(rootEl?.contains(target)) || Boolean(panelEl?.contains(target)),
		layerEl: () => panelEl ?? rootEl,
		focusOutside: true
	});

	// A chip added past the visible edge of a crowded row scrolls into view.
	let prevChipCount = untrack(() => chips.length);
	$effect(() => {
		const len = chips.length;
		const red = reduce.current;
		const dir = rtl;
		const row = chipsEl;
		const added = len > prevChipCount;
		prevChipCount = len;
		if (!row || !added || row.scrollWidth <= row.clientWidth) return;
		row.scrollTo({
			left: dir ? -row.scrollWidth : row.scrollWidth,
			behavior: red ? 'auto' : 'smooth'
		});
	});

	const full = $derived(maxChips !== undefined && chips.length >= maxChips);

	const addChip = (term: string) => {
		const value = normalize ? normalize(term) : term.trim();
		if (!value) return;
		const exists = chips.some((chip) => sameTerm(chip, value));
		if (!exists && full) {
			announce(t('filterLimit', { max: maxChips ?? 0 }));
			return;
		}
		if (!exists) {
			setChipsValue([...chips, value]);
			announce(t('filterAdded', { term: value }));
		}
		setRecents([value, ...recents.filter((recent) => !sameTerm(recent, value))].slice(0, maxRecents));
		setQueryValue('');
	};

	const removeChip = (term: string) => {
		setChipsValue(chips.filter((chip) => chip !== term));
		announce(t('filterRemoved', { term }));
		inputEl?.focus();
	};

	const removeRecent = (term: string) => {
		setRecents(recents.filter((recent) => recent !== term));
		announce(t('recentRemoved', { term }));
	};

	// Steps the marked chip from the one it is on now, so two presses in sequence
	// move two chips.
	const stepMark = (direction: 1 | -1) => {
		const list = chips;
		if (list.length === 0) {
			markedChip = null;
			return;
		}
		const at = markedChip === null ? list.length : list.indexOf(markedChip);
		const next = at + direction;
		if (next >= list.length) {
			markedChip = null;
			return;
		}
		markedChip = list[Math.max(next, 0)];
	};

	function handleInputKeyDown(event: KeyboardEvent) {
		// An input method is still composing; Enter and arrows belong to it.
		if (event.isComposing || event.keyCode === 229) return;
		const field = event.currentTarget as HTMLInputElement;
		const atStart = field.selectionStart === 0 && field.selectionEnd === 0;
		const back = rtl ? 'ArrowRight' : 'ArrowLeft';
		const forward = rtl ? 'ArrowLeft' : 'ArrowRight';

		if (marked !== null) {
			if (event.key === 'Backspace' || event.key === 'Delete') {
				event.preventDefault();
				markedChip = null;
				removeChip(marked);
				return;
			}
			if (event.key === back || event.key === forward) {
				event.preventDefault();
				stepMark(event.key === back ? -1 : 1);
				return;
			}
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				markedChip = null;
				return;
			}
			markedChip = null;
		}

		if (event.key === 'Escape' && query !== '') {
			// Clear before closing: one press undoes typing, the next leaves.
			event.preventDefault();
			event.stopPropagation();
			setQueryValue('');
			return;
		}
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!open) setOpenValue(true);
			else cursor.moveActive(event.key === 'ArrowDown' ? 1 : -1);
			return;
		}
		if (event.key === 'Enter') {
			if (!panelOpen || !active) return;
			event.preventDefault();
			addChip(active.label);
			return;
		}
		if (event.key === 'Delete' && panelOpen && active?.kind === 'recent') {
			event.preventDefault();
			removeRecent(active.label);
			return;
		}
		if (event.key === 'Backspace' && atStart && chips.length > 0) {
			// Mark first, remove on the second press: one stray key never loses a filter.
			event.preventDefault();
			const last = chips[chips.length - 1];
			markedChip = last;
			announce(t('filterMarked', { term: last }));
			return;
		}
		if (event.key === back && atStart && chips.length > 0) {
			event.preventDefault();
			stepMark(-1);
		}
	}

	// A press anywhere on the bar that is not its own control lands in the field.
	const focusField = (event: PointerEvent) => {
		const target = event.target as Element | null;
		if (disabled || target?.closest('button, input, a')) return;
		event.preventDefault();
		inputEl?.focus();
		setOpenValue(true);
	};

	// The panel is portalled out of the root, so anchor it to the root's box on
	// the viewport (React keeps it absolute inside the root instead).
	const presence = usePresence(
		() => panelOpen,
		() => (reduce.current ? 120 : 400)
	);

	const panelStyle = $derived.by(() => {
		if (!anchorRect.width) return '';
		if (below) {
			return `left: ${anchorRect.left}px; top: ${anchorRect.top + anchorRect.height + 8}px; width: ${anchorRect.width}px;`;
		}
		const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
		return `left: ${anchorRect.left}px; bottom: ${viewportHeight - anchorRect.top + 8}px; width: ${anchorRect.width}px;`;
	});

	// The glass surface: one spring pair growing from the seed pill on the bar's
	// edge to the measured panel size and back, with its own fast exit pair.
	const glassW = new Spring(SEED.width, { ...MORPH_ENTER });
	const glassH = new Spring(SEED.height, { ...MORPH_ENTER });
	const glassY = new Spring(untrack(() => (placed === 'bottom' ? -SEED_TUCK : SEED_TUCK)), {
		...MORPH_ENTER
	});
	const glassOpacity = new Tween(0, { duration: 100, easing: easeOut });
	$effect(() => {
		const isPresent = presence.isPresent;
		const targetW = panelSize.width || SEED.width;
		const targetH = panelSize.height || SEED.height;
		const isBelow = below;
		const seedY = isBelow ? -SEED_TUCK : SEED_TUCK;
		if (reduce.current) {
			void glassW.set(isPresent ? targetW : SEED.width, { instant: true });
			void glassH.set(isPresent ? targetH : SEED.height, { instant: true });
			void glassY.set(isPresent ? 0 : seedY, { instant: true });
			void glassOpacity.set(isPresent ? 1 : 0, {
				duration: isPresent ? 0 : 120,
				easing: easeOut
			});
			return;
		}
		if (isPresent) {
			glassW.stiffness = MORPH_ENTER.stiffness;
			glassW.damping = MORPH_ENTER.damping;
			glassH.stiffness = MORPH_ENTER.stiffness;
			glassH.damping = MORPH_ENTER.damping;
			glassY.stiffness = MORPH_ENTER.stiffness;
			glassY.damping = MORPH_ENTER.damping;
			glassW.target = targetW;
			glassH.target = targetH;
			glassY.target = 0;
			void glassOpacity.set(1, { duration: 100, easing: easeOut });
		} else {
			glassW.stiffness = MORPH_EXIT.stiffness;
			glassW.damping = MORPH_EXIT.damping;
			glassH.stiffness = MORPH_EXIT.stiffness;
			glassH.damping = MORPH_EXIT.damping;
			glassY.stiffness = MORPH_EXIT.stiffness;
			glassY.damping = MORPH_EXIT.damping;
			glassW.target = SEED.width;
			glassH.target = SEED.height;
			glassY.target = seedY;
			void glassOpacity.set(0, { duration: 120, delay: 100, easing: easeOut });
		}
	});

	// Content fades in once the shape has mostly arrived and leaves before it goes.
	const contentProg = new Tween(0, { duration: 180, easing: easeOut });
	$effect(() => {
		const isPresent = presence.isPresent;
		if (reduce.current) {
			void contentProg.set(isPresent ? 1 : 0, {
				duration: isPresent ? 150 : 80,
				easing: easeOut
			});
			return;
		}
		if (isPresent) void contentProg.set(1, { duration: 180, delay: 120, easing: easeOut });
		else void contentProg.set(0, { duration: 80, easing: easeOut });
	});
	const contentY = $derived((1 - contentProg.current) * (reduce.current ? 0 : below ? -6 : 6));

	// Shared highlight rect, spring-glided between rows (layoutId in React).
	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, layoutOpts);
	const hlY = new Spring(0, layoutOpts);
	const hlW = new Spring(0, layoutOpts);
	const hlH = new Spring(0, layoutOpts);
	let hlVisible = $state(false);
	$effect(() => {
		const list = listEl;
		const idx = activeIndex;
		void rows;
		void panelOpen;
		if (!list || !showList || !panelOpen) {
			hlVisible = false;
			return;
		}
		const row = list.querySelector<HTMLElement>(`[data-index="${idx}"]`);
		if (!row) {
			hlVisible = false;
			return;
		}
		const tx = row.offsetLeft;
		const ty = row.offsetTop;
		if (reduce.current || !hlVisible) {
			void hlX.set(tx, { instant: true });
			void hlY.set(ty, { instant: true });
			void hlW.set(row.offsetWidth, { instant: true });
			void hlH.set(row.offsetHeight, { instant: true });
		} else {
			hlX.target = tx;
			hlY.target = ty;
			hlW.target = row.offsetWidth;
			hlH.target = row.offsetHeight;
		}
		hlVisible = true;
	});

	// The bar itself morphs between hugging its content and spanning the root
	// (React's layout spring between w-fit and w-full). Svelte cannot tween
	// fit-content to 100%, so both widths are measured in px and sprung.
	const barW = new Spring(0, layoutOpts);
	let barInitialized = false;
	let closedW = $state(0);
	let measuredBar = $state(false);

	const measureClosedWidth = () => {
		if (!barEl || typeof document === 'undefined') return;
		const clone = barEl.cloneNode(true) as HTMLElement;
		const cloneInput = clone.querySelector('input');
		if (cloneInput) {
			cloneInput.style.width = `${Math.max(placeholder.length, 6) + 2}ch`;
			cloneInput.style.flex = 'none';
		}
		clone.style.width = 'max-content';
		clone.style.maxWidth = 'none';
		clone.style.position = 'absolute';
		clone.style.visibility = 'hidden';
		clone.style.pointerEvents = 'none';
		clone.style.left = '-9999px';
		clone.style.top = '0';
		document.body.appendChild(clone);
		const w = clone.offsetWidth;
		clone.remove();
		if (w > 0) {
			closedW = anchorRect.width ? Math.min(w, anchorRect.width) : w;
			measuredBar = true;
		}
	};

	$effect(() => {
		void chips;
		void placeholder;
		void actions;
		void anchorRect.width;
		if (!barEl) return;
		untrack(() => measureClosedWidth());
	});

	$effect(() => {
		const isOpen = open;
		const rootW = anchorRect.width;
		const naturalW = closedW;
		if (!measuredBar || !naturalW || !rootW) return;
		const target = isOpen ? rootW : naturalW;
		if (reduce.current || !barInitialized) {
			void barW.set(target, { instant: true });
			barInitialized = true;
			return;
		}
		barW.target = target;
	});
</script>

<!-- The root keeps the bar's footprint; the panel floats over the page beside it.
     Focus leaving the widget closes it (useDismiss's focusOutside), so no
     static-interaction handler is needed on the root itself. -->
<div
	bind:this={rootEl}
	class={cn('relative flex h-14 w-full max-w-xl justify-center', disabled && 'opacity-60', className)}
	onfocusout={(event) => {
		const next = event.relatedTarget as Node | null;
		if (next && (rootEl?.contains(next) || panelEl?.contains(next))) return;
		markedChip = null;
	}}
>
	{#if clientReady && presence.present}
		<div
			bind:this={panelEl}
			use:portal
			aria-hidden={!presence.isPresent || undefined}
			inert={!presence.isPresent}
			style="{panelStyle} {presence.gateStyle}"
			class="fixed z-10"
		>
			<!-- The card's glass starts as a small pill on the bar's edge and
			     springs out to the size of what it holds, then back on close.
			     Width and height animate rather than scale so the corners stay
			     true; the layer is absolute and decorative, so nothing reflows. -->
			<div
				aria-hidden="true"
				style="position: absolute; left: 50%; {below
					? 'top: 0;'
					: 'bottom: 0;'} width: {glassW.current}px; height: {glassH.current}px; opacity: {glassOpacity.current}; border-radius: {SURFACE_RADIUS}px; transform: translate(-50%, {glassY.current}px);"
				class={cn('absolute left-1/2', below ? 'top-0' : 'bottom-0', GLASS)}
			></div>
			<!-- Content waits for the shape to arrive and leaves before it goes. -->
			<div
				bind:this={contentEl}
				style="{panelFloor ? `min-height: ${panelFloor}px;` : ''} opacity: {contentProg.current}; transform: translateY({contentY}px);"
				class="relative p-2"
			>
				<div bind:this={rowsWrapEl}>
					<div class="flex h-9 items-center justify-between px-3">
						<span class="text-xs font-medium text-muted-foreground">
							{trimmed ? t('suggestions') : t('recent')}
						</span>
						{#if !trimmed && recents.length > 0}
							<button
								type="button"
								onclick={() => {
									setRecents([]);
									announce(t('recentsCleared'));
									inputEl?.focus();
								}}
								class="rounded-full px-2 py-0.5 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
							>
								{t('clear')}
							</button>
						{/if}
					</div>
					{#if showList}
						<div
							bind:this={listEl}
							id={listId}
							role="listbox"
							aria-label={trimmed ? t('suggestions') : t('recentSearches')}
							aria-busy={loading || undefined}
							class="relative max-h-[min(20rem,45vh)] overflow-y-auto overscroll-contain [scrollbar-width:thin]"
						>
							{#if hlVisible}
								<span
									aria-hidden="true"
									class="pointer-events-none absolute left-0 top-0 rounded-full bg-foreground/[0.06]"
									style="width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
								></span>
							{/if}
							{#each rows as row, index (row.id)}
								{@const selected = index === activeIndex}
								<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -- Options are driven from the combobox field (arrows, Enter) and never take focus themselves, as aria-activedescendant expects. -->
								<div
									tabindex={-1}
									id={optionId(index)}
									data-index={index}
									role="option"
									aria-selected={selected}
									onpointerdown={(event) => event.preventDefault()}
									onpointermove={() => cursor.moveTo(row.id)}
									onclick={() => addChip(row.label)}
									class="relative flex h-10 cursor-pointer items-center gap-3 rounded-full px-3 text-sm text-foreground"
								>
									{#if row.kind === 'recent'}
										<Clock aria-hidden="true" class="relative size-4 shrink-0 text-muted-foreground" />
									{:else}
										<Search aria-hidden="true" class="relative size-4 shrink-0 text-muted-foreground" />
									{/if}
									<span class="relative min-w-0 flex-1 truncate">
										{#if row.kind === 'query'}
											{row.label}
										{:else}
											{@const at = trimmed
												? row.label.toLowerCase().indexOf(trimmed.toLowerCase())
												: -1}
											{#if at < 0}
												{row.label}
											{:else}
												{row.label.slice(0, at)}<span class="font-medium"
													>{row.label.slice(at, at + trimmed.length)}</span
												>{row.label.slice(at + trimmed.length)}
											{/if}
										{/if}
									</span>
									{#if row.kind === 'recent'}
										<!-- Pointer shortcut only: the option cannot hold a second control,
										     and Delete removes the highlighted recent from the keyboard. -->
										<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
										<span
											aria-hidden="true"
											onclick={(event) => {
												event.stopPropagation();
												removeRecent(row.label);
											}}
											class="relative grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
										>
											<X class="size-3.5" />
										</span>
									{/if}
								</div>
							{/each}
						</div>
					{:else if !trimmed && emptyState !== undefined}
						<div class="px-3 pb-2 pt-1 text-sm text-muted-foreground">{@render emptyState()}</div>
					{/if}
					{#if loading}
						<div class="flex h-10 items-center gap-3 px-3 text-sm text-muted-foreground">
							<LoaderCircle aria-hidden="true" class="size-4 motion-safe:animate-spin" />
							{t('searching')}
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	<!-- Raised over the panel so the growing shape emerges from behind it. A press
	     anywhere on the bar that is not its own control lands in the field; the
	     field and buttons own keyboard interaction. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={barEl}
		onpointerdown={focusField}
		style={measuredBar ? `width: ${barW.current}px;` : undefined}
		class={cn(
			'relative z-20 flex h-14 min-w-0 items-center gap-2 ps-4',
			GLASS,
			disabled ? 'cursor-not-allowed' : 'cursor-text',
			actions ? 'pe-2' : 'pe-4',
			measuredBar ? 'max-w-full' : open ? 'w-full' : 'w-fit max-w-full'
		)}
	>
		<Search aria-hidden="true" class="size-5 shrink-0 text-muted-foreground" />
		<div
			bind:this={chipsEl}
			class={cn(
				'relative flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]',
				chips.length > 0 &&
					'-mx-1.5 px-3 [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-12px),transparent)]'
			)}
		>
			{#each chips as chip (chip)}
				<span
					in:chipIn={{ reduce: reduce.current }}
					out:chipOut={{ reduce: reduce.current }}
					animate:flip={{ duration: reduce.current ? 0 : 200, easing: easeOut }}
					style="transform-origin: {rtl ? 'right center' : 'left center'};"
					class={cn(
						'flex h-9 shrink-0 items-center gap-1 rounded-full ps-3 pe-1 text-sm text-foreground transition-[background-color,box-shadow] duration-150',
						marked === chip
							? 'bg-foreground/[0.12] ring-2 ring-inset ring-foreground/40'
							: 'bg-foreground/[0.07]'
					)}
				>
					<span class="max-w-40 truncate" title={chip}>
						{chip}
					</span>
					<button
						type="button"
						disabled={disabled}
						aria-label={t('removeFilter', { term: chip })}
						onclick={() => removeChip(chip)}
						class="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
					>
						<X aria-hidden="true" class="size-3.5" />
					</button>
				</span>
			{/each}
		</div>
		<input
			bind:this={inputEl}
			type="text"
			role="combobox"
			aria-label={label}
			aria-expanded={panelOpen}
			aria-controls={panelOpen && showList ? listId : undefined}
			aria-autocomplete="list"
			aria-activedescendant={activeOptionId}
			aria-describedby={hintId}
			autocomplete="off"
			spellcheck={false}
			enterkeyhint="search"
			{disabled}
			value={query}
			placeholder={placeholder}
			oninput={(event) => {
				setQueryValue(event.currentTarget.value);
				if (!open) setOpenValue(true);
			}}
			onfocus={() => setOpenValue(true)}
			onclick={() => setOpenValue(true)}
			onkeydown={handleInputKeyDown}
			style={open ? undefined : `width: ${Math.max(placeholder.length, 6) + 2}ch;`}
			class={cn(
				'h-9 min-w-24 text-ellipsis bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
				open && 'flex-1'
			)}
		/>
		{#if actions}
			<div class="flex shrink-0 items-center gap-1">{@render actions()}</div>
		{/if}
	</div>

	{#if name}
		{#each chips as chip (chip)}
			<input type="hidden" {name} value={chip} />
		{/each}
	{/if}
	<span id={hintId} class="sr-only">
		{t('hint')}
	</span>
	<span aria-live="polite" class="sr-only">
		{announcement.text}{announcement.count % 2 ? ' ' : ''}
	</span>
</div>
