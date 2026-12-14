import { tick, untrack } from 'svelte';
import { useHoverCapable } from '../../../hooks/use-hover-capable.svelte';
import { useLocale, useMessages } from '../../../hooks/use-messages.svelte';
import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
import { DAY, iso, monthOf, ordered, parse, shiftMonth } from './date-utils';
import { dateFormats } from './formats';
import { dateRangePickerMessages, type DateRangePickerMessages } from './messages';
import type { DateRange, DateRangePreset } from './types';

function asSingleDate(range: DateRange | null) {
	return range && range.to !== range.from ? { from: range.from, to: range.from } : range;
}

export interface DateRangePickerControllerOptions {
	/** Selection mode getter. */
	mode: () => 'range' | 'single';
	/** Controlled value getter (`undefined` when uncontrolled). */
	value: () => DateRange | null | undefined;
	/** Writes the controlled value back to the bindable prop. */
	setValueProp: (next: DateRange | null) => void;
	/** The initial range when uncontrolled. */
	defaultValue: DateRange | null;
	/** Called with the new range, or `null` when cleared, when the selection changes. */
	onValueChange?: (range: DateRange | null) => void;
	/** Month shown first, as YYYY-MM-DD. */
	defaultMonth?: string;
	/** Earliest selectable date getter, as YYYY-MM-DD. */
	min: () => string | undefined;
	/** Latest selectable date getter, as YYYY-MM-DD. */
	max: () => string | undefined;
	/** Return true for a YYYY-MM-DD date that cannot be picked. */
	isDateDisabled?: () => ((date: string) => boolean) | undefined;
	/** Quick-pick ranges getter. */
	presets: () => DateRangePreset[];
	/** BCP 47 locale getter. */
	locale: () => string | undefined;
	/** Accessible name getter. */
	label: () => string | undefined;
	/** Disables every date and control getter. */
	disabled: () => boolean;
	/** Move focus to the active date on mount getter. */
	autoFocus: () => boolean;
	/** Show the selection summary above the calendar getter. */
	showSummary: () => boolean;
	/** Controlled open getter (`undefined` when uncontrolled). */
	open: () => boolean | undefined;
	/** Whether the popover starts open when uncontrolled. */
	defaultOpen: boolean;
	/** Writes the controlled open state back to the bindable prop. */
	setOpenProp: (next: boolean) => void;
	/** Called with the next open state when the popover opens or closes. */
	onOpenChange?: (open: boolean) => void;
	/** Close an open popover after a complete selection getter. */
	closeOnSelect: () => boolean;
	/** Override any built-in string getter. */
	labels: () => Partial<DateRangePickerMessages> | undefined;
}

export type DateRangePickerView = 'days' | 'months' | 'years';

export function createDateRangePickerController(opts: DateRangePickerControllerOptions) {
	const t = useMessages('dateRangePicker', dateRangePickerMessages, () => opts.labels());
	const contextLocale = useLocale().locale;
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	const single = $derived(opts.mode() === 'single');
	// Without any locale, keep the US English output on server and client.
	const locale = $derived(opts.locale() ?? contextLocale ?? 'en-US');
	const label = $derived(opts.label() ?? t(single ? 'singleLabel' : 'label'));
	const formats = $derived(dateFormats(locale));

	const today = untrack(() => {
		const now = new Date();
		return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
	});

	// Validation (React throws during render; here at creation and on change).
	function validate() {
		const min = opts.min();
		const max = opts.max();
		if (min) parse(min);
		if (max) parse(max);
		if (min && max && min > max) throw new Error('DateRangePicker min must not exceed max.');
		if (opts.defaultMonth) parse(opts.defaultMonth);
		const v = valueNow;
		if (v) {
			parse(v.from);
			if (v.to) {
				parse(v.to);
				if (v.to < v.from) throw new Error('DateRangePicker range must be ordered.');
			}
		}
	}

	let internalValue = $state<DateRange | null>(untrack(() => opts.defaultValue));
	const selectedRaw = $derived(
		opts.value() === undefined ? internalValue : (opts.value() as DateRange | null)
	);
	const valueNow = $derived(single ? asSingleDate(selectedRaw) : selectedRaw);

	function computeInitial() {
		const min = opts.min();
		const max = opts.max();
		return (
			opts.defaultMonth ??
			valueNow?.from ??
			(min && today < min ? min : max && today > max ? max : today)
		);
	}

	let internalOpen = $state(untrack(() => opts.defaultOpen));
	const openNow = $derived(opts.open() === undefined ? internalOpen : (opts.open() as boolean));

	// Element registrations, written by the parts through bind:this effects.
	let triggerEl: HTMLButtonElement | null = null;
	let contentEl: HTMLDivElement | null = null;
	let monthTriggerEl: HTMLButtonElement | null = null;
	let yearTriggerEl: HTMLButtonElement | null = null;
	let gridEl: HTMLTableElement | null = null;

	function setOpen(next: boolean) {
		if (opts.open() === undefined) internalOpen = next;
		else opts.setOpenProp(next);
		opts.onOpenChange?.(next);
		if (!next && contentEl && document.activeElement && contentEl.contains(document.activeElement)) {
			triggerEl?.focus({ preventScroll: true });
		}
	}

	const initial = untrack(computeInitial);
	let requestedMonth = $state(monthOf(initial));
	const month = $derived.by(() => {
		const min = opts.min();
		const max = opts.max();
		return min && requestedMonth < monthOf(min)
			? monthOf(min)
			: max && requestedMonth > monthOf(max)
				? monthOf(max)
				: requestedMonth;
	});
	$effect(() => {
		if (requestedMonth !== month) requestedMonth = month;
	});

	let cursor = $state<string | null>(untrack(() => valueNow?.from ?? initial));
	let preview = $state<string | null>(null);
	let direction = $state(1);
	let announcement = $state('');
	let view = $state<DateRangePickerView>('days');
	let requestedYearPage = $state(Math.floor(Number(initial.slice(0, 4)) / 12) * 12);
	let focusChoices = $state(false);

	const headingId = untrack(
		() => `beui-date-range-picker-heading-${Math.random().toString(36).slice(2, 10)}`
	);
	const helpId = untrack(
		() => `beui-date-range-picker-help-${Math.random().toString(36).slice(2, 10)}`
	);
	const choicesId = untrack(
		() => `beui-date-range-picker-choices-${Math.random().toString(36).slice(2, 10)}`
	);

	validate();
	$effect(() => {
		// Re-validate whenever the watched inputs change (React throws on render).
		void opts.min();
		void opts.max();
		void valueNow;
		validate();
	});

	$effect(() => {
		if (!openNow && contentEl?.contains(document.activeElement)) {
			triggerEl?.focus({ preventScroll: true });
		}
	});

	let previousMode = untrack(() => opts.mode());
	$effect(() => {
		const m = opts.mode();
		if (m !== previousMode) {
			previousMode = m;
			announcement = '';
			preview = null;
		}
	});

	let wasOpen = untrack(() => openNow);
	$effect(() => {
		if (wasOpen !== openNow) {
			wasOpen = openNow;
			if (openNow) {
				// A reopened popover starts a fresh calendar session, retaining its range.
				const init = computeInitial();
				requestedMonth = monthOf(init);
				cursor = valueNow?.from ?? init;
				preview = null;
				view = 'days';
				focusChoices = false;
				announcement = '';
			}
		}
	});

	function unavailable(date: string) {
		const min = opts.min();
		const max = opts.max();
		return (
			opts.disabled() ||
			Boolean(min && date < min) ||
			Boolean(max && date > max) ||
			Boolean(opts.isDateDisabled?.()?.(date))
		);
	}

	function rangeAvailable(range: DateRange) {
		const first = parse(range.from);
		if (single) return !unavailable(range.from);
		const last = parse(range.to ?? range.from);
		if (last < first || unavailable(range.from) || unavailable(range.to ?? range.from)) {
			return false;
		}
		// Only scan interiors when the consumer supplies unavailable dates.
		if (opts.isDateDisabled?.())
			for (let time = first + DAY; time < last; time += DAY)
				if (unavailable(iso(time))) return false;
		return true;
	}

	const dates = $derived.by(() => {
		const lastDay = new Date(parse(month));
		lastDay.setUTCMonth(lastDay.getUTCMonth() + 1);
		lastDay.setUTCDate(0);
		const daysInMonth = lastDay.getUTCDate();
		return Array.from({ length: daysInMonth }, (_, index) => iso(parse(month) + index * DAY));
	});

	const active = $derived.by(() => {
		return cursor && dates.includes(cursor) && !unavailable(cursor)
			? cursor
			: (dates.find((date) => !unavailable(date)) ?? null);
	});

	// React adjusts the cursor during render; an effect keeps the same invariant.
	$effect(() => {
		if (cursor !== null && cursor !== active) cursor = active;
	});

	const shownRange = $derived.by(() => {
		return valueNow && !valueNow.to && preview && rangeAvailable(ordered(valueNow.from, preview))
			? ordered(valueNow.from, preview)
			: valueNow;
	});

	// The latest month/active pair, readable synchronously inside key handlers.
	const latest = { month, active: active as string | null };
	$effect(() => {
		latest.month = month;
		latest.active = active;
	});

	// Focus plumbing: handlers raise flags, one effect consumes them after the
	// DOM settles (React runs this check on every render).
	let returnToTrigger: 'months' | 'years' | null = null;
	let pendingFocus = opts.autoFocus();
	let focusSignal = $state(0);
	function bumpFocus() {
		focusSignal += 1;
	}
	$effect(() => {
		void focusSignal;
		void month;
		void view;
		void active;
		void tick().then(() => {
			if (returnToTrigger) {
				const target = returnToTrigger;
				returnToTrigger = null;
				(target === 'months' ? monthTriggerEl : yearTriggerEl)?.focus({ preventScroll: true });
			}
			if (!pendingFocus) return;
			pendingFocus = false;
			const button = gridEl?.querySelector<HTMLButtonElement>('button[tabindex="0"]');
			(button ?? gridEl)?.focus({ preventScroll: true });
		});
	});

	function change(range: DateRange | null) {
		const next = single ? asSingleDate(range) : range;
		if (opts.disabled() || (next && !rangeAvailable(next))) return;
		if (opts.value() === undefined) internalValue = next;
		else opts.setValueProp(next);
		opts.onValueChange?.(next);
		preview = null;
		if (next?.to && openNow && opts.closeOnSelect()) setOpen(false);
	}

	function select(date: string) {
		if (unavailable(date)) return;
		cursor = date;
		if (single) {
			change({ from: date });
			announcement = t('singleSelected', { date: formats.date.format(parse(date)) });
		} else if (!valueNow || valueNow.to) {
			change({ from: date });
			announcement = t('startSelected', { date: formats.date.format(parse(date)) });
		} else {
			const next = ordered(valueNow.from, date);
			if (!rangeAvailable(next)) {
				announcement = t('rangeUnavailable');
				return;
			}
			change(next);
			announcement = t('rangeSelected', {
				from: formats.short.format(parse(next.from)),
				to: formats.short.format(parse(next.to))
			});
		}
	}

	function navigate(
		offset: number,
		focus = false,
		target: string = latest.active ?? latest.month
	) {
		const next = shiftMonth(target, offset);
		if (
			(opts.min() && monthOf(next) < monthOf(opts.min() as string)) ||
			(opts.max() && monthOf(next) > monthOf(opts.max() as string))
		)
			return;
		latest.month = monthOf(next);
		latest.active = next;
		direction = offset > 0 ? 1 : -1;
		requestedMonth = monthOf(next);
		cursor = next;
		preview = null;
		pendingFocus = focus;
		bumpFocus();
	}

	function onKey(event: KeyboardEvent, date: string) {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === 'PageUp' || event.key === 'PageDown') {
			event.preventDefault();
			navigate((event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1), true, date);
			return;
		}
		const base = latest.active ?? date;
		const weekday = new Date(parse(base)).getUTCDay();
		const offset =
			event.key === 'ArrowLeft'
				? -1
				: event.key === 'ArrowRight'
					? 1
					: event.key === 'ArrowUp'
						? -7
						: event.key === 'ArrowDown'
							? 7
							: event.key === 'Home'
								? -weekday
								: event.key === 'End'
									? 6 - weekday
									: null;
		if (offset === null) return;
		event.preventDefault();
		let next = iso(parse(base) + offset * DAY);
		// Arrow navigation skips unavailable dates; Home/End stay within their week.
		if (event.key !== 'Home' && event.key !== 'End') {
			const step = offset < 0 ? -1 : 1;
			const minDate = opts.min();
			const maxDate = opts.max();
			for (let attempts = 0; unavailable(next) && attempts < 366; attempts++) {
				if ((minDate && next < minDate) || (maxDate && next > maxDate)) return;
				next = iso(parse(next) + step * DAY);
			}
		}
		if (unavailable(next)) return;
		const nextMonth = monthOf(next);
		direction = nextMonth >= latest.month ? 1 : -1;
		// Own event updates are visible to a second key in the same batch.
		latest.month = nextMonth;
		latest.active = next;
		pendingFocus = true;
		requestedMonth = nextMonth;
		cursor = next;
		preview = valueNow && !valueNow.to ? next : null;
		bumpFocus();
	}

	const weeks = $derived.by(() => {
		const leading = new Date(parse(month)).getUTCDay();
		const cells: (string | null)[] = [
			...Array<string | null>(leading).fill(null),
			...dates
		];
		// Six rows keep the surface stable while changing months or browsing years.
		while (cells.length < 42) cells.push(null);
		return Array.from({ length: cells.length / 7 }, (_, index) => ({
			start: iso(parse(month) + (index * 7 - leading) * DAY),
			dates: cells.slice(index * 7, index * 7 + 7)
		}));
	});

	const year = $derived(Number(month.slice(0, 4)));
	const monthIndex = $derived(Number(month.slice(5, 7)) - 1);
	const minYear = $derived(opts.min() ? Number((opts.min() as string).slice(0, 4)) : 0);
	const maxYear = $derived(opts.max() ? Number((opts.max() as string).slice(0, 4)) : 9999);
	const firstYearPage = $derived(minYear);
	// Backfill the final page so it still has twelve years when the bounds allow it.
	const lastYearPage = $derived(Math.max(minYear, maxYear - 11));
	const yearPage = $derived(
		Math.min(lastYearPage, Math.max(firstYearPage, requestedYearPage))
	);
	$effect(() => {
		if (requestedYearPage !== yearPage) requestedYearPage = yearPage;
	});
	const yearPageEnd = $derived(Math.min(yearPage + 11, maxYear));

	const previousDisabled = $derived(
		opts.disabled() ||
			(view === 'years'
				? yearPage <= firstYearPage
				: view === 'months'
					? year <= minYear
					: (year === 0 && monthIndex === 0) ||
						Boolean(opts.min() && monthOf(shiftMonth(month, -1)) < monthOf(opts.min() as string)))
	);
	const nextDisabled = $derived(
		opts.disabled() ||
			(view === 'years'
				? yearPage >= lastYearPage
				: view === 'months'
					? year >= maxYear
					: (year === 9999 && monthIndex === 11) ||
						Boolean(opts.max() && monthOf(shiftMonth(month, 1)) > monthOf(opts.max() as string)))
	);

	function closeChoices() {
		returnToTrigger = view === 'years' ? 'years' : 'months';
		view = 'days';
		bumpFocus();
	}

	function openChoices(next: 'months' | 'years') {
		if (opts.disabled()) return;
		if (view === next) {
			closeChoices();
			return;
		}
		preview = null;
		focusChoices = true;
		if (next === 'years')
			requestedYearPage = Math.min(
				lastYearPage,
				Math.max(firstYearPage, minYear + Math.floor((year - minYear) / 12) * 12)
			);
		view = next;
	}

	function goToMonth(next: string) {
		if (opts.disabled()) return;
		const clamped =
			opts.min() && next < monthOf(opts.min() as string)
				? monthOf(opts.min() as string)
				: opts.max() && next > monthOf(opts.max() as string)
					? monthOf(opts.max() as string)
					: next;
		direction = clamped >= month ? 1 : -1;
		requestedMonth = clamped;
		cursor = clamped;
		preview = null;
		closeChoices();
	}

	function page(step: -1 | 1) {
		focusChoices = false;
		if (view === 'years') {
			direction = step;
			const next = Math.min(lastYearPage, Math.max(firstYearPage, yearPage + step * 12));
			if (next === firstYearPage || next === lastYearPage) returnToTrigger = 'years';
			requestedYearPage = Math.min(
				lastYearPage,
				Math.max(firstYearPage, requestedYearPage + step * 12)
			);
			bumpFocus();
		} else if (view === 'months') {
			const next = shiftMonth(month, step * 12);
			const clamped =
				opts.min() && next < monthOf(opts.min() as string)
					? monthOf(opts.min() as string)
					: opts.max() && next > monthOf(opts.max() as string)
						? monthOf(opts.max() as string)
						: monthOf(next);
			direction = step;
			requestedMonth = clamped;
			cursor = clamped;
			if (
				Number(clamped.slice(0, 4)) === minYear ||
				Number(clamped.slice(0, 4)) === maxYear
			)
				returnToTrigger = 'months';
			bumpFocus();
		} else {
			const next = monthOf(shiftMonth(latest.active ?? month, step));
			if (
				next === (opts.min() && monthOf(opts.min() as string)) ||
				next === (opts.max() && monthOf(opts.max() as string))
			)
				returnToTrigger = 'months';
			navigate(step);
		}
	}

	const choices = $derived.by(() => {
		if (view === 'months') {
			return Array.from({ length: 12 }, (_, index) => {
				const date = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}-01`;
				return {
					id: date,
					label: formats.monthName.format(parse(date)),
					// Three columns leave a long name like "November" no room in its
					// pill, so the grid shows the short name; `label` stays the name.
					short: formats.shortMonthName.format(parse(date)),
					disabled:
						opts.disabled() ||
						Boolean(opts.min() && date < monthOf(opts.min() as string)) ||
						Boolean(opts.max() && date > monthOf(opts.max() as string))
				};
			});
		}
		return Array.from({ length: Math.max(0, yearPageEnd - yearPage + 1) }, (_, index) => {
			const choiceYear = yearPage + index;
			return {
				id: String(choiceYear),
				label: String(choiceYear),
				short: String(choiceYear),
				disabled: opts.disabled() || choiceYear < minYear || choiceYear > maxYear
			};
		});
	});

	const dayCount = $derived(
		valueNow?.to ? Math.round((parse(valueNow.to) - parse(valueNow.from)) / DAY) + 1 : null
	);

	function clear() {
		if (opts.disabled()) return;
		if (view === 'days') {
			pendingFocus = true;
			bumpFocus();
		} else returnToTrigger = view;
		change(null);
		announcement = t(single ? 'singleCleared' : 'cleared');
		if (view !== 'days') bumpFocus();
	}

	function selectPreset(range: DateRange, name: string) {
		if (!rangeAvailable(range)) return;
		if (view !== 'days') closeChoices();
		change(range);
		direction = range.from >= month ? 1 : -1;
		requestedMonth = monthOf(range.from);
		cursor = range.from;
		announcement = t('presetSelected', { name });
	}

	return {
		get value() {
			return valueNow;
		},
		get single() {
			return single;
		},
		change,
		get open() {
			return openNow;
		},
		setOpen,
		get triggerEl() {
			return triggerEl;
		},
		registerTrigger(el: HTMLButtonElement | null) {
			triggerEl = el;
		},
		get contentEl() {
			return contentEl;
		},
		registerContent(el: HTMLDivElement | null) {
			contentEl = el;
		},
		get label() {
			return label;
		},
		get locale() {
			return locale;
		},
		t,
		get disabled() {
			return opts.disabled();
		},
		get autoFocus() {
			return opts.autoFocus();
		},
		get showSummary() {
			return opts.showSummary();
		},
		get presets() {
			return opts.presets();
		},
		get today() {
			return today;
		},
		get month() {
			return month;
		},
		get view() {
			return view;
		},
		get heading() {
			return headingId;
		},
		get help() {
			return helpId;
		},
		get choicesId() {
			return choicesId;
		},
		get monthTriggerEl() {
			return monthTriggerEl;
		},
		registerMonthTrigger(el: HTMLButtonElement | null) {
			monthTriggerEl = el;
		},
		get yearTriggerEl() {
			return yearTriggerEl;
		},
		registerYearTrigger(el: HTMLButtonElement | null) {
			yearTriggerEl = el;
		},
		get monthFormat() {
			return formats.month;
		},
		get monthNameFormat() {
			return formats.monthName;
		},
		get shortMonthNameFormat() {
			return formats.shortMonthName;
		},
		get dateFormat() {
			return formats.date;
		},
		get shortFormat() {
			return formats.short;
		},
		get shortNoYearFormat() {
			return formats.shortNoYear;
		},
		get weekdays() {
			return formats.weekdays;
		},
		get year() {
			return year;
		},
		get yearPage() {
			return yearPage;
		},
		get yearPageEnd() {
			return yearPageEnd;
		},
		get previousDisabled() {
			return previousDisabled;
		},
		get nextDisabled() {
			return nextDisabled;
		},
		openChoices,
		page,
		get direction() {
			return direction;
		},
		get reduce() {
			return reduceHook.current;
		},
		get choices() {
			return choices;
		},
		get focusChoices() {
			return focusChoices;
		},
		closeChoices,
		goToMonth,
		get gridEl() {
			return gridEl;
		},
		registerGrid(el: HTMLTableElement | null) {
			gridEl = el;
		},
		get active() {
			return active;
		},
		get weeks() {
			return weeks;
		},
		get shownRange() {
			return shownRange;
		},
		get canHover() {
			return hoverHook.current;
		},
		unavailable,
		get preview() {
			return preview;
		},
		setPreview(next: string | null) {
			preview = next;
		},
		select,
		setCursor(next: string | null) {
			cursor = next;
		},
		onKey,
		get dayCount() {
			return dayCount;
		},
		clear,
		rangeAvailable,
		selectPreset,
		get announcement() {
			return announcement;
		}
	};
}

export type DateRangePickerContextValue = ReturnType<typeof createDateRangePickerController>;
