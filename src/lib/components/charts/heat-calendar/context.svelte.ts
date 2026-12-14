import { getContext } from 'svelte';
import type { HeatCalendarMessages } from './messages';
import type { HeatCalendarCell, HeatCalendarSelection } from './types';

export interface HeatCalendarTooltipData {
	date: Date;
	count: number;
	total: number;
	startDate: Date;
	endDate: Date;
	days: number;
}

export interface HeatCalendarContextValue {
	unit: string;
	t: (key: keyof HeatCalendarMessages, values?: Record<string, string | number>) => string;
	formats: {
		day: Intl.DateTimeFormat;
		month: Intl.DateTimeFormat;
		range: Intl.DateTimeFormat;
	};
	weeks: number;
	reduce: boolean;
	canHover: boolean;
	hover: HeatCalendarCell | null;
	pinned: HeatCalendarCell | null;
	spanEnd: HeatCalendarCell | null;
	step: number | null;
	setStep: (step: number | null) => void;
	settled: boolean;
	start: Date | null;
	end: Date | null;
	level: (w: number, d: number) => number;
	bucket: (v: number) => number;
	fill: (b: number) => string;
	count: (v: number) => number;
	dateOf: (w: number, d: number) => Date | null;
	future: (w: number, d: number) => boolean;
	cols: { id: string; w: number; m: number; label: string | null }[];
	clear: () => void;
	span: { lo: number; hi: number } | null;
	spanTotal: number;
	select: (cell: HeatCalendarCell) => void;
	hot: HeatCalendarCell | null;
	tip: HeatCalendarCell | null;
	hotMonth: number | null;
	setHover: (cell: HeatCalendarCell | null) => void;
	gridEl: HTMLElement | null;
	gridWidth: number;
	gridHeight: number;
	tooltipId: string;
	tooltip: HeatCalendarTooltipData | null;
	selection: HeatCalendarSelection | null;
	setSelection: (selection: HeatCalendarSelection | null) => void;
}

export const HEAT_KEY = 'beui-heat-calendar';

export function getHeatCalendar(component = 'HeatCalendar'): HeatCalendarContextValue {
	const ctx = getContext<HeatCalendarContextValue>(HEAT_KEY);
	if (!ctx) throw new Error(`${component} parts must be inside HeatCalendar.`);
	return ctx;
}
