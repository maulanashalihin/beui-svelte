<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const expandableTabsMessages = {
		label: 'Navigation tabs'
	};

	export type ExpandableTabsMessages = typeof expandableTabsMessages;

	export type ExpandableTabsItem = {
		/** Unique key for the tab, used in `value`. */
		id: string;
		/** String label - shown inside the active tab and used as the button's accessible name. */
		label: string;
		/** Icon shown in the tab button, open or closed. */
		icon: Snippet;
		/** Panel shown above the bar when this tab is active. */
		content: Snippet;
	};

	export type ExpandableTabsClassNames = {
		/** Classes for the outer shell that grows to fit the panel. */
		root?: string;
		/** Classes for the panel area above the bar. */
		panel?: string;
		/** Classes for the tab bar along the bottom. */
		bar?: string;
		/** Classes for each tab button. */
		tab?: string;
		/** Classes added to the active tab button. */
		activeTab?: string;
		/** Classes for the wrapper around each tab icon. */
		icon?: string;
		/** Classes for the active tab's label. */
		label?: string;
		/** Classes for the highlight behind the active tab. */
		pill?: string;
	};

	export interface ExpandableTabsProps {
		/** Tabs in the bar, each with an icon, label and panel content. */
		items: ExpandableTabsItem[];
		/** Active tab id, or null/undefined for the closed (bar-only) state (`bind:value`). */
		value?: string | null;
		/** The tab open at first when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the tab id when one opens, or null when the panel closes. */
		onValueChange?: (id: string | null) => void;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for inner parts: root, panel, bar, tab, activeTab, icon, label, pill. */
		classNames?: ExpandableTabsClassNames;
		/** Override any built-in string. */
		labels?: Partial<ExpandableTabsMessages>;
	}

	type Size = { width: number; height: number };

	// DynamicIsland-style real width/height motion, tuned tighter here so the
	// tab bar feels controlled instead of elastic (0.58s / 0.06 bounce),
	// converted to Svelte's per-frame spring model.
	const SHELL_SPRING = { stiffness: 0.0326, damping: 0.241 };
	// Panel content spring (0.46s / 0.08), same conversion.
	const CONTENT_SPRING = { stiffness: 0.0518, damping: 0.285 };

	// Fixed bar height keeps the content panel's bottom reserve static so the
	// open height is right on the first frame. p-2 (16) + h-9 button (36).
	const BAR_H = 52;
	const TAB_W = 32;
	const BAR_X = 16;
	const BAR_GAP = 4;
	const ROOT_BORDER = 2;
	const ICON_W = 16;
	const ACTIVE_LEFT_PAD = 10;
	const ACTIVE_RIGHT_PAD = 16;
	const LABEL_GAP = 7;
	const PANEL_DOCK_GAP = 4;

	function sameSize(a: Size | null, b: Size) {
		return a !== null && a.width === b.width && a.height === b.height;
	}

	function sameWidths(a: Record<string, number>, b: Record<string, number>) {
		const aKeys = Object.keys(a);
		const bKeys = Object.keys(b);
		if (aKeys.length !== bKeys.length) return false;
		return aKeys.every((key) => a[key] === b[key]);
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import ExpandableTabsButton from './expandable-tabs-button.svelte';

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		class: className,
		classNames,
		labels
	}: ExpandableTabsProps = $props();

	const t = useMessages('expandableTabs', expandableTabsMessages, () => labels);
	const reduce = useReducedMotion();

	const controlled = $derived(valueProp !== undefined);
	let internal = $state<string | null>(untrack(() => defaultValue));
	const activeId = $derived(controlled ? (valueProp ?? null) : internal);
	const active = $derived(items.find((item) => item.id === activeId) ?? null);
	const visualActiveId = $derived(active?.id ?? null);

	function setActive(next: string | null) {
		if (!controlled) internal = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	// Outside click / Escape closes - it behaves like an open menu.
	let rootEl = $state<HTMLDivElement | null>(null);
	useDismiss({
		open: () => visualActiveId !== null,
		onDismiss: () => setActive(null),
		layerEl: () => rootEl
	});

	// The sizer stacks every panel invisibly at natural size so the shell can
	// spring to the active one's footprint without measuring after the fact.
	let sizerEl = $state<HTMLDivElement | null>(null);
	let size = $state<Size | null>(null);

	$effect(() => {
		const el = sizerEl;
		if (!el) return;
		const measure = () => {
			const next = { width: el.offsetWidth, height: el.offsetHeight };
			if (!sameSize(size, next)) size = next;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	// Label widths from a hidden measuring row, so the active tab's spring
	// target is known before it opens.
	let measureWrapEl = $state<HTMLDivElement | null>(null);
	let labelWidths = $state<Record<string, number>>({});

	$effect(() => {
		void items;
		const wrap = measureWrapEl;
		if (!wrap) return;
		const measure = () => {
			const next: Record<string, number> = {};
			for (const node of wrap.querySelectorAll<HTMLElement>(
				'[data-expandable-tab-label]'
			)) {
				const id = node.dataset.expandableTabLabel;
				if (id) next[id] = Math.ceil(node.offsetWidth);
			}
			if (!sameWidths(untrack(() => labelWidths), next)) labelWidths = next;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		for (const node of wrap.querySelectorAll<HTMLElement>(
			'[data-expandable-tab-label]'
		)) {
			observer.observe(node);
		}
		return () => observer.disconnect();
	});

	const closedSize = $derived({
		width:
			items.length * TAB_W +
			Math.max(0, items.length - 1) * BAR_GAP +
			BAR_X +
			ROOT_BORDER,
		height: BAR_H + ROOT_BORDER
	});
	const openSize = $derived(
		size
			? {
					width: Math.max(size.width + ROOT_BORDER, closedSize.width),
					height: Math.max(size.height + ROOT_BORDER, closedSize.height)
				}
			: closedSize
	);
	const targetSize = $derived(active ? openSize : closedSize);

	function getActiveTabWidth(id: string) {
		return Math.max(
			TAB_W,
			ACTIVE_LEFT_PAD + ICON_W + LABEL_GAP + (labelWidths[id] ?? 0) + ACTIVE_RIGHT_PAD
		);
	}

	const widthSpring = new Spring(untrack(() => closedSize.width), { ...SHELL_SPRING });
	const heightSpring = new Spring(untrack(() => closedSize.height), { ...SHELL_SPRING });

	$effect(() => {
		const target = targetSize;
		if (reduce.current) {
			void widthSpring.set(target.width, { instant: true });
			void heightSpring.set(target.height, { instant: true });
			return;
		}
		widthSpring.target = target.width;
		heightSpring.target = target.height;
	});

	// Panel switching: the entering content rides the content spring while the
	// outgoing one tweens away a beat faster, popped out of layout so the two
	// never stack in flow. Content is clipped above the dock so rows never
	// pass through the icon bar, and enters from slightly above the dock line.
	const enterSpring = new Spring(untrack(() => (visualActiveId ? 1 : 0)), {
		...CONTENT_SPRING
	});
	const fade = new Tween(untrack(() => (visualActiveId ? 1 : 0)), {
		duration: 150,
		easing: easeOut
	});
	const outProg = new Tween(1, { duration: 80, easing: easeOut });
	let outgoingId = $state<string | null>(null);

	let prevPanelId = untrack(() => visualActiveId);
	$effect(() => {
		const cur = visualActiveId;
		if (cur === prevPanelId) return;
		const prev = prevPanelId;
		prevPanelId = cur;
		if (prev) {
			outgoingId = prev;
			void outProg.set(1, { duration: 0 });
			void outProg.set(0, { duration: 80, easing: easeOut });
			const timer = setTimeout(() => (outgoingId = null), 110);
			return () => clearTimeout(timer);
		}
	});

	$effect(() => {
		const cur = visualActiveId;
		if (!cur) return;
		if (reduce.current) {
			void fade.set(0, { duration: 0 });
			void fade.set(1, { duration: 150, easing: easeOut });
			return;
		}
		void enterSpring.set(0, { instant: true });
		enterSpring.target = 1;
	});

	const outgoingItem = $derived(
		outgoingId ? (items.find((item) => item.id === outgoingId) ?? null) : null
	);

	const enterStyle = $derived.by(() => {
		if (reduce.current) return `opacity: ${fade.current};`;
		const p = enterSpring.current;
		return `opacity: ${Math.min(1, Math.max(0, p))}; transform: translateY(${(1 - p) * -8}px) scale(${0.98 + 0.02 * p}); filter: blur(${Math.max(0, (1 - p) * 4)}px);`;
	});
	const exitStyle = $derived.by(() => {
		const p = outProg.current;
		if (reduce.current) return `opacity: ${p};`;
		return `opacity: ${p}; transform: translateY(${-(1 - p) * 6}px) scale(${0.98 + 0.02 * p}); filter: blur(${(1 - p) * 4}px);`;
	});
	// The outgoing slot only exists while it exits; once the panel closes with
	// nothing entering, its exit still plays from the last pose.
	const showOutgoing = $derived(outgoingItem !== null && outgoingId !== visualActiveId);
</script>

<div
	bind:this={rootEl}
	style="width: {widthSpring.current}px; height: {heightSpring.current}px; transform-origin: bottom center;"
	class={cn(
		'relative overflow-hidden rounded-[26px] border border-border bg-card',
		className,
		classNames?.root
	)}
>
	<div
		bind:this={sizerEl}
		aria-hidden="true"
		class={cn(
			'pointer-events-none invisible absolute left-0 top-0 grid w-max px-2 pt-2',
			classNames?.panel
		)}
		style="padding-bottom: {BAR_H + PANEL_DOCK_GAP}px;"
	>
		{#each items as item (item.id)}
			<div class="col-start-1 row-start-1 w-max">
				{@render item.content()}
			</div>
		{/each}
	</div>

	<div
		class={cn(
			'absolute left-0 right-0 top-0 z-10 overflow-hidden px-2 pt-2',
			classNames?.panel
		)}
		style="bottom: {BAR_H + PANEL_DOCK_GAP}px;"
	>
		<div class="relative">
			{#if active}
				<div
					style="{enterStyle} transform-origin: top center; will-change: transform, opacity, filter;"
					class="w-max"
				>
					{@render active.content()}
				</div>
			{/if}
			{#if showOutgoing && outgoingItem}
				<div
					aria-hidden="true"
					inert
					style="{exitStyle} transform-origin: top center; will-change: transform, opacity, filter;"
					class="absolute left-0 top-0 w-max"
				>
					{@render outgoingItem.content()}
				</div>
			{/if}
		</div>
	</div>

	<div
		role="tablist"
		aria-label={t('label')}
		aria-orientation="horizontal"
		style="height: {BAR_H}px;"
		class={cn(
			'absolute bottom-0 left-0 z-20 flex w-full items-center justify-between gap-1 p-2',
			classNames?.bar
		)}
	>
		{#each items as item (item.id)}
			{@const isActive = item.id === visualActiveId}
			<ExpandableTabsButton
				{item}
				active={isActive}
				reduce={reduce.current}
				expandedWidth={getActiveTabWidth(item.id)}
				labelWidth={labelWidths[item.id] ?? 0}
				tabClass={classNames?.tab}
				activeTabClass={classNames?.activeTab}
				iconClass={classNames?.icon}
				labelClass={classNames?.label}
				pillClass={classNames?.pill}
				onSelect={() => setActive(isActive ? null : item.id)}
			/>
		{/each}
	</div>
</div>

<div
	aria-hidden="true"
	class="pointer-events-none fixed left-0 top-0 -z-10 flex opacity-0"
	bind:this={measureWrapEl}
>
	{#each items as item (item.id)}
		<span
			data-expandable-tab-label={item.id}
			class={cn(
				'whitespace-nowrap text-sm font-medium leading-none',
				classNames?.label
			)}
		>
			{item.label}
		</span>
	{/each}
</div>
