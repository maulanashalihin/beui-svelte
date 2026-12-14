import { getContext } from 'svelte';
import type { LiquidityHeatmapMessages } from './messages';
import type { buildLiquidityHeatmap } from './model';

export type LiquidityModel = ReturnType<typeof buildLiquidityHeatmap>;

export interface LiquidityContextValue {
	columns: LiquidityModel['columns'];
	prices: LiquidityModel['prices'];
	maximum: number;
	ceiling: number;
	unit: string;
	formatPrice: (value: number) => string;
	formatSize: (value: number) => string;
	t: (key: keyof LiquidityHeatmapMessages, values?: Record<string, string | number>) => string;
}

export const LIQUIDITY_KEY = 'beui-liquidity-heatmap';

export function getLiquidityHeatmap(component = 'LiquidityHeatmap'): LiquidityContextValue {
	const ctx = getContext<LiquidityContextValue>(LIQUIDITY_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside LiquidityHeatmap.`);
	return ctx;
}
