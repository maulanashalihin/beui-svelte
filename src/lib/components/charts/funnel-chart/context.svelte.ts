import { getContext } from 'svelte';
import type { buildFunnel } from './model';
import type { FunnelChartMessages } from './messages';

export type FunnelModel = ReturnType<typeof buildFunnel>;

export interface FunnelContextValue {
	rows: FunnelModel['rows'];
	first: number;
	last: number;
	conversion: number | null;
	direction: 'vertical' | 'horizontal';
	unit: string;
	formatValue: (value: number) => string;
	t: (key: keyof FunnelChartMessages, values?: Record<string, string | number>) => string;
}

export const FUNNEL_KEY = 'beui-funnel-chart';

export function getFunnelChart(component = 'FunnelChart'): FunnelContextValue {
	const ctx = getContext<FunnelContextValue>(FUNNEL_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside FunnelChart.`);
	return ctx;
}
