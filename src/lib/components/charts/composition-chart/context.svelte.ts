import { getContext } from 'svelte';
import type { CompositionChartMessages } from './messages';
import type { buildComposition } from './model';

export type CompositionModel = ReturnType<typeof buildComposition>;
export type CompositionColumn = CompositionModel['columns'][number];

export interface CompositionContextValue {
	rows: CompositionModel['rows'];
	columns: CompositionModel['columns'];
	index: number;
	column: CompositionColumn | undefined;
	select: (next: string) => void;
	view: 'bar' | 'area';
	label: string;
	t: (key: keyof CompositionChartMessages, values?: Record<string, string | number>) => string;
	formatValue: (value: number) => string;
	pinned: string | null;
	setPinned: (id: string | null) => void;
	highlight: string | null;
	setHovered: (id: string | null) => void;
	setFocused: (id: string | null) => void;
	reduce: boolean;
	canHover: boolean;
	/** Element the tooltip anchors to (the plot box). */
	plotEl: HTMLElement | null;
}

export const COMPOSITION_KEY = 'beui-composition-chart';

export function getCompositionChart(component = 'CompositionChart'): CompositionContextValue {
	const ctx = getContext<CompositionContextValue>(COMPOSITION_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside CompositionChart.`);
	return ctx;
}
