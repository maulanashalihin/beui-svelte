import { getContext } from 'svelte';
import type { XYChartT } from '../xy/messages';
import type { XYRow } from '../xy/model';
import type { XYDomain } from '../xy/scale';

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const barChartMessages = {
	label: 'Bar chart',
	inspect: '{label}: inspect categories'
};

export type BarChartMessages = typeof barChartMessages;

export type BarChartT = (
	key: keyof BarChartMessages & string,
	values?: Record<string, string | number>
) => string;

export interface BarChartContextValue {
	/** Normalized series rows (all series, hidden included). */
	rows: readonly XYRow[];
	/** Normalized category labels. */
	categories: readonly string[];
	/** Rows not currently hidden. */
	visibleRows: readonly XYRow[];
	/** Per-category sums over the visible rows. */
	totals: readonly number[];
	/** Visual order: category indices sorted by `sort` (ties keep given order). */
	order: readonly number[];
	/** Hidden series ids. */
	hidden: readonly string[];
	/** Toggle a series' visibility. */
	toggle: (id: string) => void;
	/** Series id highlighted from the legend hover, or `null`. */
	highlight: string | null;
	/** Set the legend-hover highlight. */
	setHovered: (id: string | null) => void;
	/** Value-axis domain and ticks. */
	domain: XYDomain;
	/** Place series bars side by side or stack them per category. */
	layout: 'grouped' | 'stacked';
	/** Draw bars upward from the bottom or rightward from the left. */
	orientation: 'vertical' | 'horizontal';
	/** Formats values in the tooltip and data table. */
	formatValue: (value: number) => string;
	/** Axis tick labels. */
	formatTick: (value: number) => string;
	/** Accessible name for the chart. */
	label: string;
	/** Inspected category id, resolved against the data, or `null`. */
	activeId: string | null;
	/** Index of the inspected category, or -1. */
	activeIndex: number;
	/** Inspect a category by label, or clear with `null`. */
	setActive: (id: string | null) => void;
	/** Whether the tooltip readout is open. */
	open: boolean;
	/** Open or close the tooltip readout. */
	setOpen: (open: boolean) => void;
	/** Whether a finger is currently dragging on the plot. */
	touching: boolean;
	/** Report a touch drag on the plot. */
	setTouching: (touching: boolean) => void;
	/** The plot overlay element the tooltip anchors to. */
	plotEl: HTMLElement | null;
	/** Register the plot overlay element. */
	setPlotEl: (el: HTMLElement | null) => void;
	/** Overlay size in px (the band × value area). */
	geometry: { width: number; height: number };
	/** Publish the overlay size. */
	setGeometry: (geometry: { width: number; height: number }) => void;
	/** Id of the tooltip element the inspector is described by. */
	tooltipId: string;
	/** Whether the user asked the OS to reduce motion. */
	reduce: boolean;
	/** Whether the device has a true hover (mouse / trackpad). */
	canHover: boolean;
	/** Bar-chart message resolver. */
	t: BarChartT;
	/** Shared `xyChart` message resolver. */
	xy: XYChartT;
}

export const BAR_CHART_KEY = 'beui-bar-chart';

export function useBarChart(): BarChartContextValue {
	const ctx = getContext<BarChartContextValue>(BAR_CHART_KEY);
	if (!ctx) throw new Error('Bar chart parts must be rendered inside BarChart.');
	return ctx;
}
