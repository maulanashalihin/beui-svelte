<script lang="ts" module>
	export interface CandlestickChartPlotProps {
		/** Plot height in px. */
		height?: number;
		/** Classes merged onto the plot box. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { useElementWidth } from '../xy/use-width.svelte';
	import { getCandlestickChart } from './context.svelte';

	let { height = 320, class: className }: CandlestickChartPlotProps = $props();

	const ctx = getCandlestickChart('CandlestickChartPlot');

	const AXIS = 64;
	const VOLUME_SHARE = 0.18;
	const GAP = 8;

	const springOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	let plotEl = $state<HTMLDivElement | null>(null);
	const ew = useElementWidth(() => plotEl);
	const width = $derived(ew.width);
	let pointerY = $state<number | null>(null);

	const candles = $derived(ctx.candles);
	const scale = $derived(ctx.scale);
	const plotWidth = $derived(Math.max(0, width - AXIS));
	const priceHeight = $derived(height * (1 - VOLUME_SHARE) - GAP);
	const slot = $derived(candles.length ? plotWidth / candles.length : 0);
	const bodyW = $derived(Math.max(1, slot * 0.62));

	function yOf(price: number) {
		return ((scale.max - price) / (scale.max - scale.min || 1)) * priceHeight;
	}
	const ticks = $derived(
		Array.from({ length: 5 }, (_, i) => scale.max - ((scale.max - scale.min) * (i + 0.5)) / 5)
	);

	type CandleState = {
		wickTop: Spring<number>;
		wickH: Spring<number>;
		bodyTop: Spring<number>;
		bodyH: Spring<number>;
		volTop: Spring<number>;
		volH: Spring<number>;
		opacity: Tween<number>;
	};
	let states = $state(new Map<string, CandleState>());
	const lastLine = new Spring(0, springOpts);
	let lastInit = false;

	$effect(() => {
		const list = candles;
		const red = ctx.reduce;
		let changed = false;
		const next = new Map<string, CandleState>();
		list.forEach((candle, index) => {
			const top = yOf(Math.max(candle.open, candle.close));
			const bodyH = Math.max(1, Math.abs(yOf(candle.open) - yOf(candle.close)));
			const wickTop = yOf(candle.high);
			const wickH = Math.max(1, yOf(candle.low) - wickTop);
			const volH = Math.max(0.5, (candle.volume / scale.volumeMax) * height * VOLUME_SHARE);
			const existing = untrack(() => states.get(candle.id));
			const dimmed = ctx.active !== null && ctx.active !== index;
			if (existing) {
				next.set(candle.id, existing);
				if (red) {
					void existing.wickTop.set(wickTop, { instant: true });
					void existing.wickH.set(wickH, { instant: true });
					void existing.bodyTop.set(top, { instant: true });
					void existing.bodyH.set(bodyH, { instant: true });
					void existing.volTop.set(height - volH, { instant: true });
					void existing.volH.set(volH, { instant: true });
					void existing.opacity.set(dimmed ? 0.45 : 1, { duration: 0 });
				} else {
					void existing.wickTop.set(wickTop, { instant: true });
					void existing.wickH.set(wickH, { instant: true });
					void existing.bodyTop.set(top, { instant: true });
					void existing.bodyH.set(bodyH, { instant: true });
					void existing.volTop.set(height - volH, { instant: true });
					void existing.volH.set(volH, { instant: true });
					void existing.opacity.set(dimmed ? 0.45 : 1, { duration: 300, easing: easeOut });
				}
			} else {
				const st: CandleState = {
					wickTop: new Spring(wickTop, springOpts),
					wickH: new Spring(wickH, springOpts),
					bodyTop: new Spring(top, springOpts),
					bodyH: new Spring(bodyH, springOpts),
					volTop: new Spring(height - volH, springOpts),
					volH: new Spring(volH, springOpts),
					opacity: new Tween(red ? 1 : 0, { easing: easeOut })
				};
				next.set(candle.id, st);
				changed = true;
				if (!red) {
					void st.opacity.set(dimmed ? 0.45 : 1, {
						duration: 300,
						delay: Math.min(index * 12, 600),
						easing: easeOut
					});
				}
			}
		});
		if (changed || next.size !== untrack(() => states.size)) states = next;
	});

	$effect(() => {
		const lp = ctx.lastPrice;
		if (lp === undefined) return;
		const target = yOf(lp);
		if (!lastInit) {
			lastInit = true;
			void lastLine.set(target, { instant: true });
		} else if (ctx.reduce) void lastLine.set(target, { instant: true });
		else void lastLine.set(target, { instant: true });
	});

	const focus = $derived(ctx.active !== null ? candles[ctx.active] : candles.at(-1));
	const crossX = $derived(ctx.active !== null ? ctx.active * slot + slot / 2 : null);
	const priceAtPy = (py: number) => scale.max - (py / priceHeight) * (scale.max - scale.min);

	function onPointerMove(event: PointerEvent) {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const x = event.clientX - rect.left;
		const py = event.clientY - rect.top;
		if (x > plotWidth || !slot) return;
		ctx.setActive(Math.min(candles.length - 1, Math.max(0, Math.floor(x / slot))));
		pointerY = py <= priceHeight ? py : null;
	}

	function onKeyDown(event: KeyboardEvent) {
		const current = ctx.active ?? candles.length - 1;
		let next: number | null = current;
		if (event.key === 'ArrowLeft') next = Math.max(0, current - 1);
		else if (event.key === 'ArrowRight') next = Math.min(candles.length - 1, current + 1);
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = candles.length - 1;
		else if (event.key === 'Escape') next = null;
		else return;
		event.preventDefault();
		pointerY = null;
		ctx.setActive(next);
	}
</script>

<div
	bind:this={plotEl}
	role="slider"
	tabindex={0}
	aria-label={ctx.label}
	aria-valuemin={0}
	aria-valuemax={Math.max(0, candles.length - 1)}
	aria-valuenow={ctx.active ?? Math.max(0, candles.length - 1)}
	aria-valuetext={focus
		? ctx.t('valueText', {
				label: focus.label,
				open: ctx.formatPrice(focus.open),
				high: ctx.formatPrice(focus.high),
				low: ctx.formatPrice(focus.low),
				close: ctx.formatPrice(focus.close)
			})
		: undefined}
	onpointermove={onPointerMove}
	onpointerleave={() => {
		ctx.setActive(null);
		pointerY = null;
	}}
	onkeydown={onKeyDown}
	onblur={() => ctx.setActive(null)}
	class={cn(
		'relative w-full cursor-crosshair touch-pan-y select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring',
		className
	)}
	style="height: {height}px;"
>
	{#if width > 0}
		<svg width={width} {height} class="absolute inset-0 overflow-visible" aria-hidden="true">
			{#each ticks as tick (tick)}
				<line
					x1={0}
					x2={plotWidth}
					y1={yOf(tick)}
					y2={yOf(tick)}
					stroke="var(--border)"
					stroke-dasharray="2 6"
				/>
			{/each}
			{#each candles as candle, index (candle.id)}
				{@const st = states.get(candle.id)}
				{@const up = candle.close >= candle.open}
				{@const cx = index * slot + slot / 2}
				<g
					class={up ? 'fill-emerald-500 stroke-emerald-500' : 'fill-rose-500 stroke-rose-500'}
					opacity={st ? st.opacity.current : 1}
				>
					<line
						x1={cx}
						x2={cx}
						y1={st ? st.wickTop.current : yOf(candle.high)}
						y2={(st ? st.wickTop.current : yOf(candle.high)) + (st ? st.wickH.current : Math.max(1, yOf(candle.low) - yOf(candle.high)))}
						vector-effect="non-scaling-stroke"
						stroke-width={1}
					/>
					<rect
						x={cx - bodyW / 2}
						y={st ? st.bodyTop.current : yOf(Math.max(candle.open, candle.close))}
						width={bodyW}
						height={st ? st.bodyH.current : Math.max(1, Math.abs(yOf(candle.open) - yOf(candle.close)))}
						stroke-width={0}
					/>
					<rect
						x={cx - bodyW / 2}
						y={st ? st.volTop.current : height - Math.max(0.5, (candle.volume / scale.volumeMax) * height * VOLUME_SHARE)}
						width={bodyW}
						height={st ? st.volH.current : Math.max(0.5, (candle.volume / scale.volumeMax) * height * VOLUME_SHARE)}
						stroke-width={0}
						opacity={0.28}
					/>
				</g>
			{/each}
			{#if ctx.lastPrice !== undefined}
				<line
					x1={0}
					x2={plotWidth}
					y1={lastLine.current}
					y2={lastLine.current}
					stroke="var(--foreground)"
					stroke-opacity={0.45}
					stroke-dasharray="3 4"
				/>
			{/if}
			{#if crossX !== null}
				<line x1={crossX} x2={crossX} y1={0} y2={height} stroke="var(--foreground)" stroke-opacity={0.3} />
			{/if}
			{#if pointerY !== null}
				<line x1={0} x2={plotWidth} y1={pointerY} y2={pointerY} stroke="var(--foreground)" stroke-opacity={0.3} />
			{/if}
		</svg>
	{/if}

	{#if width > 0}
		{#each ticks as tick (tick)}
			<span
				class="pointer-events-none absolute right-0 -translate-y-1/2 pr-1 font-mono text-xs text-muted-foreground tabular-nums"
				style="top: {yOf(tick)}px;"
			>
				{ctx.formatPrice(tick)}
			</span>
		{/each}
	{/if}
	{#if width > 0 && ctx.lastPrice !== undefined}
		<div
			class="pointer-events-none absolute top-0 right-0"
			style="transform: translateY({lastLine.current}px);"
		>
			<span class="block -translate-y-1/2 rounded-full bg-primary px-2 py-0.5 font-mono text-xs text-primary-foreground tabular-nums">
				{ctx.formatPrice(ctx.lastPrice)}
			</span>
		</div>
	{/if}
	{#if width > 0 && pointerY !== null}
		<span
			class="pointer-events-none absolute right-0 -translate-y-1/2 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground tabular-nums"
			style="top: {pointerY}px;"
		>
			{ctx.formatPrice(priceAtPy(pointerY))}
		</span>
	{/if}
</div>
