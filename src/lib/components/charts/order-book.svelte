<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { orderBookMessages, type OrderBookMessages } from './order-book/messages';
	export type {
		DepthLevel as OrderBookDepthLevel,
		DepthSummary as OrderBookDepthSummaryData
	} from './order-book/model';
	export type { OrderBookActiveLevel } from './order-book/context.svelte';

	export type OrderBookLevel = {
		/** Price of the level, in the quote asset. */
		price: number;
		/** Amount resting at this price, in the base asset. */
		size: number;
	};

	export interface OrderBookProps {
		/** Snapshot of buy levels. Equal prices are combined; invalid and zero sizes are omitted. */
		bids: readonly OrderBookLevel[];
		/** Snapshot of sell levels. Supply new arrays when the book changes. */
		asks: readonly OrderBookLevel[];
		/** Number of nearest levels to show on each side. */
		levels?: number;
		/** Last traded price. Omit to show the midpoint of the best bid and ask. */
		lastPrice?: number;
		/** Accessible name for the book. Default: "Order book" */
		label?: string;
		/** Symbol of the traded asset, shown beside sizes. Default: "" */
		baseSymbol?: string;
		/** Symbol prices are quoted in, shown beside prices. Default: "USD" */
		quoteSymbol?: string;
		/** Formats prices, the spread and averages. Defaults to 2 decimal places. */
		formatPrice?: (value: number) => string;
		/** Formats sizes and totals. Defaults to compact notation, e.g. 1.2K. */
		formatSize?: (value: number) => string;
		/**
		 * The level whose depth is inspected: it and every better level on its side
		 * are highlighted, and `OrderBookDepthSummary` totals them. Controlled (`bind:activeLevel`).
		 */
		activeLevel?: OrderBookActiveLevel;
		/** The initial inspected level when uncontrolled. Default: null */
		defaultActiveLevel?: OrderBookActiveLevel;
		/** Called with the level, or null, when the inspected level changes. */
		onActiveLevelChange?: (level: OrderBookActiveLevel) => void;
		/** Makes each price a button, for example to fill an order ticket. */
		onLevelSelect?: (level: import('./order-book/model').DepthLevel, side: 'bid' | 'ask') => void;
		/** Override any built-in string. */
		labels?: Partial<import('./order-book/messages').OrderBookMessages>;
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import OrderBookBalance from './order-book/balance.svelte';
	import {
		ORDER_BOOK_KEY,
		type OrderBookActiveLevel,
		type OrderBookContextValue
	} from './order-book/context.svelte';
	import OrderBookHeader from './order-book/header.svelte';
	import { orderBookMessages } from './order-book/messages';
	import { buildOrderBook, summarizeDepth } from './order-book/model';
	import OrderBookSide from './order-book/side.svelte';
	import OrderBookSpread from './order-book/spread.svelte';

	const priceFmt = new Intl.NumberFormat('en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	const sizeFmt = new Intl.NumberFormat('en-US', {
		notation: 'compact',
		maximumFractionDigits: 1
	});

	let {
		bids,
		asks,
		levels = 9,
		lastPrice,
		label,
		baseSymbol = '',
		quoteSymbol = 'USD',
		formatPrice,
		formatSize,
		activeLevel: activeLevelProp = $bindable(),
		defaultActiveLevel = null,
		onActiveLevelChange,
		onLevelSelect,
		labels,
		children,
		class: className
	}: OrderBookProps = $props();

	const t = useMessages('orderBook', orderBookMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	const book = $derived(buildOrderBook(bids, asks, levels));
	let internalActive = $state<OrderBookActiveLevel>(untrack(() => defaultActiveLevel));
	const rawActive = $derived(activeLevelProp === undefined ? internalActive : activeLevelProp);
	const activeIndex = $derived(
		rawActive
			? (rawActive.side === 'bid' ? book.bids : book.asks).findIndex(
					(level) => level.price === rawActive.price
				)
			: -1
	);
	const active = $derived(
		rawActive && activeIndex >= 0 ? { side: rawActive.side, index: activeIndex } : null
	);
	const summary = $derived(
		active
			? summarizeDepth(
					(active.side === 'bid' ? book.bids : book.asks).slice(0, active.index + 1),
					active.side
				)
			: null
	);
	const price = $derived(
		lastPrice != null && Number.isFinite(lastPrice) && lastPrice > 0 ? lastPrice : book.midpoint
	);

	function setActiveLevel(level: OrderBookActiveLevel) {
		if (activeLevelProp === undefined) internalActive = level;
		else activeLevelProp = level;
		onActiveLevelChange?.(level);
	}

	const ctx: OrderBookContextValue = {
		get bids() {
			return book.bids;
		},
		get asks() {
			return book.asks;
		},
		get bidTotal() {
			return book.bidTotal;
		},
		get askTotal() {
			return book.askTotal;
		},
		get maxTotal() {
			return book.maxTotal;
		},
		get midpoint() {
			return book.midpoint;
		},
		get spread() {
			return book.spread;
		},
		get active() {
			return active;
		},
		get summary() {
			return summary;
		},
		setActiveLevel,
		get onLevelSelect() {
			return onLevelSelect;
		},
		get price() {
			return price;
		},
		get baseSymbol() {
			return baseSymbol;
		},
		get quoteSymbol() {
			return quoteSymbol;
		},
		formatPrice: (v) => (formatPrice ? formatPrice(v) : priceFmt.format(v)),
		formatSize: (v) => (formatSize ? formatSize(v) : sizeFmt.format(v)),
		t,
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		}
	};
	setContext(ORDER_BOOK_KEY, ctx);
</script>

<section
	aria-label={label ?? t('label')}
	class={cn(
		'w-full max-w-[560px] overflow-hidden rounded-2xl border border-border bg-background font-mono text-xs tabular-nums',
		className
	)}
>
	{#if children}
		{@render children()}
	{:else}
		<OrderBookHeader />
		<OrderBookSide side="ask" />
		<OrderBookSpread />
		<OrderBookSide side="bid" />
		<OrderBookBalance />
	{/if}
</section>
