import { getContext } from 'svelte';
import type { ReturnsCalendarMessages } from './messages';
import type { ReturnsCalendarCell, ReturnsCalendarSelection } from './types';

export interface ReturnsCalendarContextValue {
	years: number[];
	months: string[];
	cols: { name: string; initial: string; m: number }[];
	t: (key: keyof ReturnsCalendarMessages, values?: Record<string, string | number>) => string;
	reduce: boolean;
	canHover: boolean;
	hover: ReturnsCalendarCell | null;
	pinned: ReturnsCalendarCell | null;
	spanEnd: ReturnsCalendarCell | null;
	settled: boolean;
	totals: number[];
	valueAt: (y: number, m: number) => number;
	range: number;
	clear: () => void;
	span: { lo: number; hi: number } | null;
	yearSpan: { lo: number; hi: number } | null;
	hot: ReturnsCalendarCell | null;
	tip: ReturnsCalendarCell | null;
	sweepRow: number | null;
	tipValue: number;
	tipLabel: string;
	tipNote: string | null;
	enter: (y: number, m: number) => void;
	press: (y: number, m: number) => void;
	clearOnEscape: (e: { key: string }) => void;
	setHover: (cell: ReturnsCalendarCell | null) => void;
	gridEl: HTMLElement | null;
	gridWidth: number;
	gridHeight: number;
	tooltipId: string;
	selection: ReturnsCalendarSelection | null;
	setSelection: (selection: ReturnsCalendarSelection | null) => void;
}

export const RETURNS_KEY = 'beui-returns-calendar';

export function getReturnsCalendar(component = 'ReturnsCalendar'): ReturnsCalendarContextValue {
	const ctx = getContext<ReturnsCalendarContextValue>(RETURNS_KEY);
	if (!ctx) throw new Error(`${component} parts must be inside ReturnsCalendar.`);
	return ctx;
}
