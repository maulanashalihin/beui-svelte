/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const liquidityHeatmapMessages = {
	label: 'Liquidity heatmap',
	unit: 'units',
	empty: 'No liquidity data',
	table: 'Liquidity by price and time',
	cell: '{time}, {price}: {size} {unit}',
	cellEmpty: '{time}, {price}: No data',
	noData: 'No data',
	market: 'Market {price}',
	legend: 'Resting liquidity · {unit}'
};

export type LiquidityHeatmapMessages = typeof liquidityHeatmapMessages;
