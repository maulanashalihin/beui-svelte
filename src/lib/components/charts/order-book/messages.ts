/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const orderBookMessages = {
	label: 'Order book',
	price: 'Price',
	size: 'Size',
	total: 'Total',
	cumulativeTotal: 'Cumulative total',
	asksTable: 'Asks · sell orders',
	bidsTable: 'Bids · buy orders',
	noAsks: 'No asks',
	noBids: 'No bids',
	referencePrice: 'Reference price:',
	spreadUnavailable: 'Spread unavailable',
	crossedBook: 'Crossed book',
	spread: 'Spread {spread} · {percent}%',
	bids: 'Bids',
	asks: 'Asks',
	visibleDepth: 'Visible depth',
	depthPlaceholder: 'Hover a level to see the cost of filling up to it',
	average: 'Avg'
};

export type OrderBookMessages = typeof orderBookMessages;
