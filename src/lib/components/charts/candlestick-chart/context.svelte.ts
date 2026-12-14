import { getContext } from 'svelte';
import type { CandlestickChartMessages } from './messages';

export type Candle = {
	/** Stable id, such as the open timestamp. */
	id: string;
	/** Axis and readout label, such as "14:05". */
	label: string;
	/** Price at the start of the period. Green when `close` is at or above it. */
	open: number;
	/** Highest price in the period, the top of the wick. */
	high: number;
	/** Lowest price in the period, the bottom of the wick. */
	low: number;
	/** Price at the end of the period. */
	close: number;
	/** Amount traded in the period, drawn as a bar along the bottom. */
	volume: number;
};

export interface CandlestickContextValue {
	candles: readonly Candle[];
	lastPrice: number | undefined;
	active: number | null;
	setActive: (next: number | null) => void;
	scale: { min: number; max: number; volumeMax: number };
	formatPrice: (value: number) => string;
	formatVolume: (value: number) => string;
	label: string;
	t: (key: keyof CandlestickChartMessages, values?: Record<string, string | number>) => string;
	reduce: boolean;
}

export const CANDLESTICK_KEY = 'beui-candlestick-chart';

export function getCandlestickChart(component = 'CandlestickChart'): CandlestickContextValue {
	const ctx = getContext<CandlestickContextValue>(CANDLESTICK_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside CandlestickChart.`);
	return ctx;
}
