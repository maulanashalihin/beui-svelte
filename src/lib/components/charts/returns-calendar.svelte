<script lang="ts" module>
	export { returnsCalendarMessages, type ReturnsCalendarMessages } from './returns-calendar/messages';
	export type {
		ReturnsCalendarCell,
		ReturnsCalendarProps,
		ReturnsCalendarSelection,
		ReturnsCalendarTooltipData
	} from './returns-calendar/types';
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import type { ReturnsCalendarContextValue } from './returns-calendar/context.svelte';
	import { RETURNS_KEY } from './returns-calendar/context.svelte';
	import ReturnsCalendarGrid from './returns-calendar/grid.svelte';
	import { returnsCalendarMessages } from './returns-calendar/messages';
	import ReturnsCalendarTooltip from './returns-calendar/tooltip.svelte';
	import type {
		ReturnsCalendarCell,
		ReturnsCalendarProps,
		ReturnsCalendarSelection
	} from './returns-calendar/types';
	import { compound, MONTHS, monthColumns, same, YEAR } from './returns-calendar/utils';

	let {
		years = [],
		returns = [],
		selection: selectionProp = $bindable(),
		defaultSelection = null,
		onSelectionChange,
		labels,
		class: className,
		children
	}: ReturnsCalendarProps = $props();

	const t = useMessages('returnsCalendar', returnsCalendarMessages, () => labels);
	const { locale } = useLocale();
	const monthData = $derived(monthColumns(locale));
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	let storedHover = $state<ReturnsCalendarCell | null>(null);
	let internalSelection = $state<ReturnsCalendarSelection | null>(untrack(() => defaultSelection));
	let settled = $state(false);
	let gridEl = $state<HTMLElement | null>(null);
	let gridWidth = $state(0);
	let gridHeight = $state(0);
	const tooltipId = untrack(() => `beui-returns-${Math.random().toString(36).slice(2, 10)}`);

	$effect(() => {
		const timer = setTimeout(
			() => (settled = true),
			reduceHook.current ? 0 : (years.length + 13) * 20 + 500
		);
		return () => clearTimeout(timer);
	});

	const validCell = (cell: ReturnsCalendarCell) =>
		Number.isInteger(cell.y) &&
		Number.isInteger(cell.m) &&
		cell.y >= 0 &&
		cell.y < years.length &&
		cell.m >= 0 &&
		cell.m <= YEAR;

	const requestedSelection = $derived(
		selectionProp === undefined ? internalSelection : selectionProp
	);
	const selection = $derived(
		requestedSelection &&
			validCell(requestedSelection.start) &&
			(!requestedSelection.end ||
				(validCell(requestedSelection.end) &&
					(requestedSelection.start.m === YEAR) === (requestedSelection.end.m === YEAR)))
			? requestedSelection
			: null
	);
	const hover = $derived(storedHover && validCell(storedHover) ? storedHover : null);

	$effect(() => {
		if (requestedSelection && !selection && selectionProp === undefined) internalSelection = null;
		if (storedHover && !hover) storedHover = null;
	});

	const rows = $derived(years.map((_, y) => MONTHS.map((_, m) => returns[y]?.[m] ?? 0)));
	const totals = $derived(rows.map(compound));
	const flat = $derived(rows.flat());
	const valueAt = (y: number, m: number) => returns[y]?.[m] ?? 0;
	const range = 8;

	const pinned = $derived(selection?.start ?? null);
	const spanEnd = $derived(selection?.end ?? null);

	function setSelection(next: ReturnsCalendarSelection | null) {
		if (selectionProp === undefined) internalSelection = next;
		else selectionProp = next;
		onSelectionChange?.(next);
	}
	function clearSelection() {
		setSelection(null);
	}

	const ci = (c: ReturnsCalendarCell) => c.y * 12 + c.m;
	const anchored = $derived(pinned !== null && pinned.m !== YEAR);
	const spanTo = $derived(spanEnd ?? (anchored && hover && hover.m !== YEAR ? hover : null));
	const span = $derived(
		anchored && pinned
			? spanTo
				? { lo: Math.min(ci(pinned), ci(spanTo)), hi: Math.max(ci(pinned), ci(spanTo)) }
				: { lo: ci(pinned), hi: ci(pinned) }
			: null
	);
	const spanValue = $derived(span ? compound(flat.slice(span.lo, span.hi + 1)) : 0);

	const yearAnchored = $derived(pinned !== null && pinned.m === YEAR);
	const yearTo = $derived(spanEnd ?? (yearAnchored && hover && hover.m === YEAR ? hover : null));
	const yearSpan = $derived(
		yearAnchored && pinned
			? {
					lo: Math.min(pinned.y, (yearTo ?? pinned).y),
					hi: Math.max(pinned.y, (yearTo ?? pinned).y)
				}
			: null
	);
	const yearSpanValue = $derived(
		yearSpan ? compound(flat.slice(yearSpan.lo * 12, (yearSpan.hi + 1) * 12)) : 0
	);

	function select(cell: ReturnsCalendarCell) {
		if (spanEnd || same(pinned, cell.y, cell.m)) clearSelection();
		else if (pinned && (pinned.m === YEAR) === (cell.m === YEAR))
			setSelection({ start: pinned, end: cell });
		else setSelection({ start: cell });
	}

	const hot = $derived(hover ?? spanEnd ?? pinned);
	const tip = $derived(spanEnd ?? hover ?? pinned);
	const sweepRow = $derived(!yearAnchored && hot?.m === YEAR ? hot.y : null);
	const showSpan = $derived(span !== null && span.lo !== span.hi);
	const showYearSpan = $derived(yearSpan !== null && yearSpan.lo !== yearSpan.hi);
	const tipValue = $derived(
		showYearSpan
			? yearSpanValue
			: showSpan && span
				? spanValue
				: tip
					? tip.m === YEAR
						? totals[tip.y]
						: valueAt(tip.y, tip.m)
					: 0
	);
	const months = $derived(monthData.months);
	const tipLabel = $derived(
		showYearSpan && yearSpan
			? `${years[yearSpan.lo]} – ${years[yearSpan.hi]}`
			: showSpan && span
				? `${months[span.lo % 12]} ${years[Math.floor(span.lo / 12)]} – ${months[span.hi % 12]} ${years[Math.floor(span.hi / 12)]}`
				: tip
					? tip.m === YEAR
						? `${years[tip.y]}`
						: `${months[tip.m]} ${years[tip.y]}`
					: ''
	);
	const tipNote = $derived(
		showYearSpan && yearSpan
			? t('years', { count: yearSpan.hi - yearSpan.lo + 1 })
			: showSpan && span
				? t('months', { count: span.hi - span.lo + 1 })
				: tip?.m === YEAR
					? t('forYear')
					: null
	);

	const ctx: ReturnsCalendarContextValue = {
		get years() {
			return years;
		},
		get months() {
			return monthData.months;
		},
		get cols() {
			return monthData.cols;
		},
		t,
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		},
		get hover() {
			return hover;
		},
		get pinned() {
			return pinned;
		},
		get spanEnd() {
			return spanEnd;
		},
		get settled() {
			return settled;
		},
		get totals() {
			return totals;
		},
		valueAt,
		range,
		clear: clearSelection,
		get span() {
			return span;
		},
		get yearSpan() {
			return yearSpan;
		},
		get hot() {
			return hot;
		},
		get tip() {
			return tip;
		},
		get sweepRow() {
			return sweepRow;
		},
		get tipValue() {
			return tipValue;
		},
		get tipLabel() {
			return tipLabel;
		},
		get tipNote() {
			return tipNote;
		},
		enter: (y, m) => (storedHover = { y, m }),
		press: (y, m) => select({ y, m }),
		clearOnEscape: (e) => {
			if (e.key === 'Escape') clearSelection();
		},
		setHover: (cell) => (storedHover = cell),
		get gridEl() {
			return gridEl;
		},
		set gridEl(el) {
			gridEl = el;
		},
		get gridWidth() {
			return gridWidth;
		},
		set gridWidth(v) {
			gridWidth = v;
		},
		get gridHeight() {
			return gridHeight;
		},
		set gridHeight(v) {
			gridHeight = v;
		},
		tooltipId,
		get selection() {
			return selection;
		},
		setSelection
	};
	setContext(RETURNS_KEY, ctx);
</script>

<div class={['w-[480px] max-w-full [--ink-l:0.5] dark:[--ink-l:1]', className].filter(Boolean).join(' ')}>
	{#if children}
		{@render children()}
	{:else}
		<ReturnsCalendarGrid>
			<ReturnsCalendarTooltip />
		</ReturnsCalendarGrid>
	{/if}
</div>
