import { getContext } from 'svelte';
import type { OrderBookMessages } from './messages';
import type { buildOrderBook, DepthLevel, DepthSummary } from './model';

/** A level identified by its side and price, so it survives snapshot updates. */
export type OrderBookActiveLevel = { side: 'bid' | 'ask'; price: number } | null;

export type OrderBookModel = ReturnType<typeof buildOrderBook>;

export interface OrderBookContextValue {
	bids: DepthLevel[];
	asks: DepthLevel[];
	bidTotal: number;
	askTotal: number;
	maxTotal: number;
	midpoint: number | null;
	spread: number | null;
	active: { side: 'bid' | 'ask'; index: number } | null;
	summary: DepthSummary | null;
	setActiveLevel: (level: OrderBookActiveLevel) => void;
	onLevelSelect?: (level: DepthLevel, side: 'bid' | 'ask') => void;
	price: number | null;
	baseSymbol: string;
	quoteSymbol: string;
	formatPrice: (value: number) => string;
	formatSize: (value: number) => string;
	t: (key: keyof OrderBookMessages, values?: Record<string, string | number>) => string;
	reduce: boolean;
	canHover: boolean;
}

export const ORDER_BOOK_KEY = 'beui-order-book';

export function getOrderBook(component = 'OrderBook'): OrderBookContextValue {
	const ctx = getContext<OrderBookContextValue>(ORDER_BOOK_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside OrderBook.`);
	return ctx;
}
