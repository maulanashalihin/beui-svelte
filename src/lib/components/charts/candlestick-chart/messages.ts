/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const candlestickChartMessages = {
	label: 'Candlestick chart',
	candle: 'Candle',
	open: 'O',
	high: 'H',
	low: 'L',
	close: 'C',
	volume: 'Vol',
	valueText: '{label}: open {open}, high {high}, low {low}, close {close}'
};

export type CandlestickChartMessages = typeof candlestickChartMessages;
