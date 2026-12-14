<script lang="ts" module>
	export { heatCalendarMessages, type HeatCalendarMessages } from './heat-calendar/messages';
	export type {
		HeatCalendarCell,
		HeatCalendarProps,
		HeatCalendarSelection
	} from './heat-calendar/types';
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import type { HeatCalendarContextValue } from './heat-calendar/context.svelte';
	import { HEAT_KEY } from './heat-calendar/context.svelte';
	import HeatCalendarGrid from './heat-calendar/grid.svelte';
	import HeatCalendarLegend from './heat-calendar/legend.svelte';
	import { heatCalendarMessages } from './heat-calendar/messages';
	import HeatCalendarTooltip from './heat-calendar/tooltip.svelte';
	import type {
		HeatCalendarCell,
		HeatCalendarProps,
		HeatCalendarSelection
	} from './heat-calendar/types';
	import {
		addDays,
		dateFormats,
		EMPTY,
		mondayOf,
		startOfDay,
		STEPS
	} from './heat-calendar/utils';

	let {
		unit: unitProp,
		weeks = 16,
		maxCount = 14,
		values,
		endDate: endDateProp,
		color = 'var(--accent)',
		selection: selectionProp = $bindable(),
		defaultSelection = null,
		onSelectionChange,
		labels,
		class: className,
		children
	}: HeatCalendarProps = $props();

	const t = useMessages('heatCalendar', heatCalendarMessages, () => labels);
	const { locale } = useLocale();
	const formats = $derived(dateFormats(locale));
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	let storedHover = $state<HeatCalendarCell | null>(null);
	let internalSelection = $state<HeatCalendarSelection | null>(untrack(() => defaultSelection));
	let step = $state<number | null>(null);
	let settled = $state(false);
	let today = $state<Date | null>(null);
	let gridEl = $state<HTMLElement | null>(null);
	let gridWidth = $state(0);
	let gridHeight = $state(0);
	const tooltipId = untrack(() => `beui-heat-${Math.random().toString(36).slice(2, 10)}`);

	$effect(() => {
		if (endDateProp) return;
		today = startOfDay(new Date());
	});

	$effect(() => {
		const timer = setTimeout(() => (settled = true), reduceHook.current ? 0 : (weeks + 7) * 18 + 500);
		return () => clearTimeout(timer);
	});

	const end = $derived(endDateProp ? startOfDay(endDateProp) : today);
	const start = $derived(end ? addDays(mondayOf(end), -(weeks - 1) * 7) : null);

	const level = (w: number, d: number) => Math.max(0, Math.min(1, values?.[w]?.[d] ?? 0));
	const bucket = (v: number) => Math.min(4, Math.floor(v * 5));
	const fill = (b: number) =>
		b === 0 ? EMPTY : `color-mix(in srgb, ${color} ${STEPS[b]}%, transparent)`;
	const count = (v: number) => Math.round(v * maxCount);
	const dateOf = (w: number, d: number) => (start ? addDays(start, w * 7 + d) : null);
	const future = (w: number, d: number) => {
		const date = dateOf(w, d);
		return end !== null && date !== null && date > end;
	};

	const validCell = (cell: HeatCalendarCell) =>
		Number.isInteger(cell.w) &&
		Number.isInteger(cell.d) &&
		cell.w >= 0 &&
		cell.w < weeks &&
		cell.d >= 0 &&
		cell.d < 7 &&
		!future(cell.w, cell.d);

	const requestedSelection = $derived(
		selectionProp === undefined ? internalSelection : selectionProp
	);
	const selection = $derived(
		requestedSelection &&
			validCell(requestedSelection.start) &&
			(!requestedSelection.end || validCell(requestedSelection.end))
			? requestedSelection
			: null
	);
	const hover = $derived(storedHover && validCell(storedHover) ? storedHover : null);

	$effect(() => {
		if (requestedSelection && !selection && selectionProp === undefined) internalSelection = null;
		if (storedHover && !hover) storedHover = null;
	});

	const cols = $derived.by(() => {
		const list = Array.from({ length: weeks }, (_, w) => {
			const date = start ? addDays(start, w * 7) : null;
			const m = date ? date.getUTCMonth() : -1;
			const fresh =
				start !== null &&
				date !== null &&
				(w === 0 || addDays(start, (w - 1) * 7).getUTCMonth() !== m);
			return { id: `w${w}`, w, m, label: fresh && date ? formats.month.format(date) : null };
		});
		if (list[1]?.label || list[2]?.label) list[0].label = null;
		return list;
	});

	const pinned = $derived(selection?.start ?? null);
	const spanEnd = $derived(selection?.end ?? null);
	const idx = (c: HeatCalendarCell) => c.w * 7 + c.d;

	function setSelection(next: HeatCalendarSelection | null) {
		if (selectionProp === undefined) internalSelection = next;
		else selectionProp = next;
		onSelectionChange?.(next);
	}
	function clearSelection() {
		setSelection(null);
	}
	const spanTo = $derived(spanEnd ?? (pinned ? (hover ?? pinned) : null));
	const span = $derived(
		pinned && spanTo
			? { lo: Math.min(idx(pinned), idx(spanTo)), hi: Math.max(idx(pinned), idx(spanTo)) }
			: null
	);
	const spanTotal = $derived.by(() => {
		if (!span) return 0;
		let total = 0;
		for (let i = span.lo; i <= span.hi; i++) {
			if (future(Math.floor(i / 7), i % 7)) break;
			total += count(level(Math.floor(i / 7), i % 7));
		}
		return total;
	});

	function select(cell: HeatCalendarCell) {
		if (spanEnd) {
			clearSelection();
		} else if (pinned && idx(pinned) === idx(cell)) {
			setSelection(null);
		} else if (pinned) {
			setSelection({ start: pinned, end: cell });
		} else {
			setSelection({ start: cell });
		}
	}

	const hot = $derived(hover ?? spanEnd ?? pinned);
	const tip = $derived(spanEnd ?? hover ?? pinned);
	const tipDate = $derived(tip ? dateOf(tip.w, tip.d) : null);
	const hotMonth = $derived(hot ? (dateOf(hot.w, hot.d)?.getUTCMonth() ?? null) : null);
	const tooltip = $derived.by(() => {
		if (!tip || !tipDate) return null;
		return {
			date: tipDate,
			count: count(level(tip.w, tip.d)),
			total: spanTotal,
			startDate: start && span ? addDays(start, span.lo) : tipDate,
			endDate: start && span ? addDays(start, span.hi) : tipDate,
			days: span ? span.hi - span.lo + 1 : 1
		};
	});

	const ctx: HeatCalendarContextValue = {
		get unit() {
			return unitProp ?? t('unit');
		},
		t,
		get formats() {
			return formats;
		},
		get weeks() {
			return weeks;
		},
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
		get step() {
			return step;
		},
		setStep: (next) => (step = next),
		get settled() {
			return settled;
		},
		get start() {
			return start;
		},
		get end() {
			return end;
		},
		level,
		bucket,
		fill,
		count,
		dateOf,
		future,
		get cols() {
			return cols;
		},
		clear: clearSelection,
		get span() {
			return span;
		},
		get spanTotal() {
			return spanTotal;
		},
		select,
		get hot() {
			return hot;
		},
		get tip() {
			return tip;
		},
		get hotMonth() {
			return hotMonth;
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
		get tooltip() {
			return tooltip;
		},
		get selection() {
			return selection;
		},
		setSelection
	};
	setContext(HEAT_KEY, ctx);
</script>

<div class={['w-fit max-w-full', className].filter(Boolean).join(' ')}>
	{#if children}
		{@render children()}
	{:else}
		<HeatCalendarGrid>
			<HeatCalendarTooltip />
		</HeatCalendarGrid>
		<HeatCalendarLegend />
	{/if}
</div>
