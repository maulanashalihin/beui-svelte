<script lang="ts" module>
	export interface LiquidityHeatmapPlotProps {
		/** Classes merged onto the plot wrapper. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getLiquidityHeatmap } from './context.svelte';
	import { pricePosition } from './model';

	let { class: className }: LiquidityHeatmapPlotProps = $props();

	const ctx = getLiquidityHeatmap('LiquidityHeatmapPlot');
	const reduce = useReducedMotion();

	const colors = ['#17233b', '#254f80', '#217c90', '#27af98', '#97d56b', '#f4df76'];
	function heatColor(value: number, max: number) {
		return colors[Math.min(colors.length - 1, Math.floor((max > 0 ? value / max : 0) * colors.length))];
	}

	const columns = $derived(ctx.columns);
	const prices = $derived(ctx.prices);

	let rootEl = $state<HTMLDivElement | null>(null);
	let wrapEl = $state<HTMLDivElement | null>(null);
	const tooltipId = untrack(() => `beui-liquidity-${Math.random().toString(36).slice(2, 10)}`);
	let active = $state<string | null>(null);
	let cursor = $state<string | null>(null);

	const keys = $derived(prices.flatMap((price) => columns.map((column) => JSON.stringify([column.id, price]))));
	const validCursor = $derived(cursor !== null && keys.includes(cursor) ? cursor : keys[0]);

	$effect(() => {
		if (cursor !== null && !keys.includes(cursor)) cursor = null;
		if (active !== null && !keys.includes(active)) active = null;
	});

	const activeIndex = $derived(active === null ? -1 : keys.indexOf(active));
	const row = $derived(activeIndex >= 0 && columns.length ? Math.floor(activeIndex / columns.length) : 0);
	const col = $derived(activeIndex >= 0 && columns.length ? activeIndex % columns.length : 0);
	const selected = $derived(activeIndex >= 0 ? columns[col] : null);
	const size = $derived(selected?.levels.get(prices[row]));

	// Trace path: interpolate point numbers when topology is unchanged.
	type Pt = { x: number; y: number } | null;
	const rawPoints = $derived(
		columns.map((column, index) => {
			const y = column.price === undefined ? null : pricePosition(column.price, prices);
			return y === null ? null : { x: index + 0.5, y };
		})
	);
	let fromPts = $state<Pt[]>(untrack(() => rawPoints));
	let toPts = $state<Pt[]>(untrack(() => rawPoints));
	const tw = new Tween(1, { easing: easeOut });

	$effect(() => {
		const next = rawPoints;
		const current = untrack(() => toPts);
		const same =
			current.length === next.length &&
			current.every((p, i) => (p === null && next[i] === null) || (p !== null && next[i] !== null && p.x === next[i]!.x && p.y === next[i]!.y));
		if (same) return;
		const t = untrack(() => tw.current);
		const from = untrack(() => fromPts);
		const base: Pt[] =
			current.length === next.length
				? next.map((p, i) => {
						const c = current[i];
						const f = from[i];
						if (p === null || c === null || f === null) return p;
						return { x: f.x + (c.x - f.x) * t, y: f.y + (c.y - f.y) * t };
					})
				: next;
		fromPts = base;
		toPts = next;
		void tw.set(0, { duration: 0 });
		void tw.set(1, { duration: reduce.current ? 0 : 280, easing: easeOut });
	});

	const tracePath = $derived.by(() => {
		const t = tw.current;
		let connected = false;
		return toPts
			.map((p, i) => {
				const f = fromPts[i];
				const y = p === null || f === null ? (p?.y ?? null) : f.y + (p.y - f.y) * t;
				if (y === null) {
					connected = false;
					return '';
				}
				const command = connected ? 'L' : 'M';
				connected = true;
				return `${command}${i + 0.5},${y}`;
			})
			.join(' ');
	});

	const anchorPoint = $derived.by(() => {
		const wrap = wrapEl;
		if (!wrap || activeIndex < 0) return { x: 0.5, y: 0.5 };
		const cell = wrap.querySelector<HTMLElement>(`[data-cell="${activeIndex}"]`);
		if (!cell) return { x: 0.5, y: 0.5 };
		const wr = wrap.getBoundingClientRect();
		const cr = cell.getBoundingClientRect();
		if (!wr.width || !wr.height) return { x: 0.5, y: 0.5 };
		return {
			x: (cr.left + cr.width / 2 - wr.left) / wr.width,
			y: (cr.top + cr.height / 2 - wr.top) / wr.height
		};
	});

	function onCellKeydown(event: KeyboardEvent, rowIndex: number, columnIndex: number) {
		if (event.key === 'Escape') {
			active = null;
			return;
		}
		const moves: Record<string, [number, number]> = {
			ArrowRight: [rowIndex, columnIndex + 1],
			ArrowLeft: [rowIndex, columnIndex - 1],
			ArrowDown: [rowIndex + 1, columnIndex],
			ArrowUp: [rowIndex - 1, columnIndex],
			Home: [rowIndex, 0],
			End: [rowIndex, columns.length - 1]
		};
		if (!(event.key in moves)) return;
		event.preventDefault();
		const [r, c] = moves[event.key];
		if (r < 0 || r >= prices.length) return;
		if (c < 0 || c >= columns.length) return;
		const next = r * columns.length + c;
		rootEl?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus();
	}
</script>

{#if !prices.length || !columns.length}
	<p class={cn('py-16 text-center text-sm text-muted-foreground', className)}>{ctx.t('empty')}</p>
{:else}
	<div class={cn('overflow-x-auto', className)} bind:this={rootEl}>
		<div class="relative" style="min-width: {Math.max(480, columns.length * 24)}px; padding-right: 72px;">
			<div class="relative" bind:this={wrapEl}>
				<table aria-label={ctx.t('table')} class="w-full table-fixed border-separate border-spacing-[2px]">
					<thead class="sr-only">
						<tr>
							{#each columns as column (column.id)}
								<th scope="col">{column.label}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each prices as price, rowIndex (price)}
							<tr>
								{#each columns as column, columnIndex (column.id)}
									{@const value = column.levels.get(price)}
									{@const key = JSON.stringify([column.id, price])}
									{@const cellIndex = rowIndex * columns.length + columnIndex}
									<td class="p-0">
										<button
											type="button"
											data-cell={cellIndex}
											tabindex={key === validCursor ? 0 : -1}
											aria-label={value === undefined
												? ctx.t('cellEmpty', { time: column.label, price: ctx.formatPrice(price) })
												: ctx.t('cell', {
														time: column.label,
														price: ctx.formatPrice(price),
														size: ctx.formatSize(value),
														unit: ctx.unit
													})}
											aria-describedby={key === active ? tooltipId : undefined}
											class="relative block h-6 w-full rounded-[2px] bg-muted/30 outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:z-10"
											onpointerenter={(event) => {
												if (event.pointerType !== 'touch') {
													active = key;
												}
											}}
											onpointerleave={() => (active = null)}
											onfocus={(event) => {
												cursor = key;
												active = key;
											}}
											onblur={() => (active = null)}
											onclick={(event) => {
												active = key;
											}}
											onkeydown={(event) => onCellKeydown(event, rowIndex, columnIndex)}
										>
											<span
												aria-hidden="true"
												class="pointer-events-none absolute inset-0 rounded-[2px]"
												style="opacity: {value === undefined ? 0 : 1}; background-color: {heatColor(value ?? 0, ctx.ceiling)}; transition: opacity 280ms {EASE_OUT_CSS}, background-color 280ms {EASE_OUT_CSS};"
											></span>
											{#if key === active}
												<span
													aria-hidden="true"
													class="pointer-events-none absolute inset-0 rounded-[2px] ring-1 ring-inset ring-white"
												></span>
											{/if}
										</button>
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
				<div
					aria-hidden="true"
					class="absolute -right-[72px] top-0 bottom-0 flex w-16 flex-col justify-around text-right font-mono text-[11px] tabular-nums text-muted-foreground"
				>
					{#each prices as price (price)}
						<span>{ctx.formatPrice(price)}</span>
					{/each}
				</div>
				<svg
					aria-hidden="true"
					class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
					viewBox="0 0 {columns.length} {prices.length}"
					preserveAspectRatio="none"
				>
					<path d={tracePath} fill="none" stroke="black" stroke-opacity="0.35" stroke-width="4" vector-effect="non-scaling-stroke" />
					<path d={tracePath} fill="none" stroke="white" stroke-opacity="0.9" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
				</svg>
			</div>
			<div aria-hidden="true" class="mt-3 flex justify-between font-mono text-[11px] text-muted-foreground">
				{#each columns.filter((_, i) => i % Math.max(1, Math.ceil(columns.length / 5)) === 0 || i === columns.length - 1) as column (column.id)}
					<span>{column.label}</span>
				{/each}
			</div>
		</div>
		<Tooltip
			open={active !== null}
			id={tooltipId}
			onOpenChange={(open) => {
				if (!open) active = null;
			}}
		>
			<TooltipAnchor el={wrapEl} />
			<TooltipContent {anchorPoint}>
				{#if selected}
					<span class="flex flex-col gap-1 font-mono text-xs">
						<span class="text-muted-foreground">{selected.label} · {ctx.formatPrice(prices[row])}</span>
						<span class="inline-flex items-center tabular-nums">
							{size === undefined ? ctx.t('noData') : ''}
							{#if size !== undefined}
								<NumberTicker
									value={size}
									format={() => ctx.formatSize(size)}
									suffix={` ${ctx.unit}`}
									duration={0.35}
									startOnView={false}
								/>
							{/if}
						</span>
						{#if selected.price !== undefined && Number.isFinite(selected.price)}
							<span class="text-muted-foreground">{ctx.t('market', { price: ctx.formatPrice(selected.price) })}</span>
						{/if}
					</span>
				{/if}
			</TooltipContent>
		</Tooltip>
	</div>
{/if}
