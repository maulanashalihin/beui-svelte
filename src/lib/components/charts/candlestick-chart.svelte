<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { candlestickChartMessages, type CandlestickChartMessages } from './candlestick-chart/messages';
	export type { Candle } from './candlestick-chart/context.svelte';

	export interface CandlestickChartProps {
		/** Price candles in time order, each with open, high, low, close and volume. */
		candles: readonly import('./candlestick-chart/context.svelte').Candle[];
		/** Draws a dashed line and tag at this price, usually the last trade. */
		lastPrice?: number;
		/**
		 * Controlled crosshair candle, by `id`, so it stays on the same candle as
		 * new ones arrive (`bind:activeId`). Pair with `onActiveIdChange`.
		 */
		activeId?: string | null;
		/** The initial crosshair candle id when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the candle id, or `null`, when the crosshair moves or leaves. */
		onActiveIdChange?: (id: string | null) => void;
		/** Formats prices on the axis, readout and last-price tag. Defaults to up to 2 decimals. */
		formatPrice?: (value: number) => string;
		/** Formats volume in the readout. Defaults to compact notation (1.2K). */
		formatVolume?: (value: number) => string;
		/** Accessible name for the chart. */
		label?: string;
		/** Override any built-in string. */
		labels?: Partial<import('./candlestick-chart/messages').CandlestickChartMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import {
		CANDLESTICK_KEY,
		type CandlestickContextValue
	} from './candlestick-chart/context.svelte';
	import CandlestickChartLegend from './candlestick-chart/legend.svelte';
	import { candlestickChartMessages } from './candlestick-chart/messages';
	import CandlestickChartPlot from './candlestick-chart/plot.svelte';

	const defaultPrice = (value: number) =>
		value.toLocaleString('en-US', { maximumFractionDigits: 2 });
	const defaultVolume = (value: number) =>
		new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

	let {
		candles,
		lastPrice,
		activeId: activeIdProp = $bindable(),
		defaultActiveId = null,
		onActiveIdChange,
		formatPrice,
		formatVolume,
		label,
		labels,
		class: className,
		children
	}: CandlestickChartProps = $props();

	const t = useMessages('candlestickChart', candlestickChartMessages, () => labels);
	const reduceHook = useReducedMotion();

	let internalActive = $state<string | null>(untrack(() => defaultActiveId));
	const rawActive = $derived(activeIdProp === undefined ? internalActive : activeIdProp);
	const activeIndex = $derived(
		rawActive === null ? -1 : candles.findIndex((candle) => candle.id === rawActive)
	);
	const active = $derived(activeIndex >= 0 ? activeIndex : null);

	function setActive(next: number | null) {
		const id = next === null ? null : (candles[next]?.id ?? null);
		if (activeIdProp === undefined) internalActive = id;
		else activeIdProp = id;
		onActiveIdChange?.(id);
	}

	const scale = $derived.by(() => {
		const lows = candles.map((candle) => candle.low);
		const highs = candles.map((candle) => candle.high);
		if (lastPrice !== undefined) {
			lows.push(lastPrice);
			highs.push(lastPrice);
		}
		const min = lows.length ? Math.min(...lows) : 0;
		const max = highs.length ? Math.max(...highs) : 1;
		const pad = Math.max((max - min) * 0.08, max * 0.0005, 0.0001);
		const volumeMax = Math.max(1, ...candles.map((candle) => candle.volume));
		return { min: min - pad, max: max + pad, volumeMax };
	});

	const ctx: CandlestickContextValue = {
		get candles() {
			return candles;
		},
		get lastPrice() {
			return lastPrice;
		},
		get active() {
			return active;
		},
		setActive,
		get scale() {
			return scale;
		},
		formatPrice: (v) => (formatPrice ? formatPrice(v) : defaultPrice(v)),
		formatVolume: (v) => (formatVolume ? formatVolume(v) : defaultVolume(v)),
		get label() {
			return label ?? t('label');
		},
		t,
		get reduce() {
			return reduceHook.current;
		}
	};
	setContext(CANDLESTICK_KEY, ctx);
</script>

<div class={cn('w-full', className)}>
	{#if children}
		{@render children()}
	{:else}
		<div class="grid gap-3">
			<CandlestickChartLegend />
			<CandlestickChartPlot />
		</div>
	{/if}
</div>
