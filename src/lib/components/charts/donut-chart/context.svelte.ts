import { getContext } from 'svelte';
import type { PlacedSegment } from './model';

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const donutChartMessages = {
	label: 'Donut chart',
	total: 'Total'
};

export type DonutChartMessages = typeof donutChartMessages;

export type DonutChartT = (
	key: keyof DonutChartMessages & string,
	values?: Record<string, string | number>
) => string;

export interface DonutChartContextValue {
	/** Segments laid out on the ring (zero/invalid values left out). */
	placed: readonly PlacedSegment[];
	/** Sum of the valid segment values. */
	total: number;
	/** Centerline radius in viewBox units. */
	radius: number;
	/** Ring thickness in viewBox units. */
	thickness: number;
	/** Focused segment id (shared by ring, center and legend), or `null`. */
	active: string | null;
	/** Focus a segment by id, or clear with `null`. */
	setActive: (id: string | null) => void;
	/** Called when a legend item is clicked, if provided. */
	onSelect?: (id: string) => void;
	/** Marks a legend item as pressed. */
	selectedId: string | null;
	/** Formats values in the center and legend. */
	formatValue: (value: number) => string;
	/** Accessible name for the chart. */
	label: string;
	/** Donut-chart message resolver. */
	t: DonutChartT;
	/** Whether the user asked the OS to reduce motion. */
	reduce: boolean;
	/** Whether the device has a true hover (mouse / trackpad). */
	canHover: boolean;
}

export const DONUT_CHART_KEY = 'beui-donut-chart';

export function useDonutChart(): DonutChartContextValue {
	const ctx = getContext<DonutChartContextValue>(DONUT_CHART_KEY);
	if (!ctx) throw new Error('Donut chart parts must be rendered inside DonutChart.');
	return ctx;
}
