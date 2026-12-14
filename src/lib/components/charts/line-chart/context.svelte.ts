import { getContext } from 'svelte';
import type { XYChartT } from '../xy/messages';
import type { XYRow } from '../xy/model';
import type { XYCurve } from '../xy/path';
import type { XYDomain } from '../xy/scale';

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const lineChartMessages = {
	label: 'Line chart',
	loading: 'Loading data',
	loadingStatus: 'Loading',
	inspect: '{label}: inspect values'
};

export type LineChartMessages = typeof lineChartMessages;

export type LineChartT = (
	key: keyof LineChartMessages & string,
	values?: Record<string, string | number>
) => string;

export interface LineChartContextValue {
	/** Normalized series rows (all series, hidden included). */
	rows: readonly XYRow[];
	/** Normalized category labels. */
	categories: readonly string[];
	/** Rows not currently hidden. */
	visibleRows: readonly XYRow[];
	/** Hidden series ids. */
	hidden: readonly string[];
	/** Toggle a series' visibility. */
	toggle: (id: string) => void;
	/** Series id highlighted from the legend hover, or `null`. */
	highlight: string | null;
	/** Set the legend-hover highlight. */
	setHovered: (id: string | null) => void;
	/** Value-axis domain and ticks for the visible series. */
	domain: XYDomain;
	/** `area` fills each line down to zero with a fading gradient. */
	variant: 'line' | 'area';
	/** How points are joined. */
	curve: XYCurve;
	/** Formats values in the tooltip and inspector. */
	formatValue: (value: number) => string;
	/** Axis tick labels. */
	formatTick: (value: number) => string;
	/** Accessible name for the chart. */
	label: string;
	/** Data loading state. */
	status: 'ready' | 'loading';
	/** Whether the loading placeholder is showing. */
	loading: boolean;
	/** Shown over the placeholder while loading. */
	loadingLabel: string;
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
	/** The plot overlay element the tooltip portals into. */
	overlayEl: HTMLElement | null;
	/** Register the plot overlay element. */
	setOverlayEl: (el: HTMLElement | null) => void;
	/** Plot-area size in px (excluding the axis gutters). */
	geometry: { width: number; height: number };
	/** Publish the plot-area size. */
	setGeometry: (geometry: { width: number; height: number }) => void;
	/** Id of the tooltip element the inspector is described by. */
	tooltipId: string;
	/** Whether the user asked the OS to reduce motion. */
	reduce: boolean;
	/** Whether the device has a true hover (mouse / trackpad). */
	canHover: boolean;
	/** Line-chart message resolver. */
	t: LineChartT;
	/** Shared `xyChart` message resolver. */
	xy: XYChartT;
}

export const LINE_CHART_KEY = 'beui-line-chart';

export function useLineChart(): LineChartContextValue {
	const ctx = getContext<LineChartContextValue>(LINE_CHART_KEY);
	if (!ctx) throw new Error('Line chart parts must be rendered inside LineChart.');
	return ctx;
}
