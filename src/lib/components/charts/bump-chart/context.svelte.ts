import { getContext } from 'svelte';
import type { BumpChartMessages } from './messages';
import type { buildBumpChart } from './model';

export type BumpModel = ReturnType<typeof buildBumpChart>;
export type BumpRow = BumpModel['rows'][number];

export interface BumpContextValue {
	rows: BumpRow[];
	ranks: BumpModel['ranks'];
	maxRank: number;
	height: number;
	x: (index: number) => number;
	y: (rank: number) => number;
	periods: readonly string[];
	label: string;
	t: (key: keyof BumpChartMessages, values?: Record<string, string | number>) => string;
	pinned: string | null;
	highlighted: string | null;
	select: (id: string | null) => void;
	setHovered: (id: string | null) => void;
	setFocused: (id: string | null) => void;
	reduce: boolean;
	canHover: boolean;
}

export const BUMP_KEY = 'beui-bump-chart';

export function getBumpChart(component = 'BumpChart'): BumpContextValue {
	const ctx = getContext<BumpContextValue>(BUMP_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside BumpChart.`);
	return ctx;
}
