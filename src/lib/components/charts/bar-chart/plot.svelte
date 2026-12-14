<script lang="ts" module>
	export interface BarChartPlotProps {
		/** Plot height in px. Horizontal charts default to 36px per category. */
		height?: number;
		/** Width of the category label gutter for horizontal bars, in px. Default: 96 */
		labelWidth?: number;
		/** Draws grid lines at the value axis ticks. Default: true */
		showGrid?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useInView } from '../../../hooks/use-in-view.svelte';
	import { cn } from '../../../utils';
	import XYGridLines from '../xy/axis.svelte';
	import XYInspector from '../xy/inspector.svelte';
	import { labelStride } from '../xy/scale';
	import XYTickLabels from '../xy/tick-labels.svelte';
	import { useElementWidth } from '../xy/use-width.svelte';
	import type { BarDatum } from './bar.svelte';
	import BarGroup from './bar-group.svelte';
	import CategoryLabel from './category-label.svelte';
	import { useBarChart } from './context.svelte';

	let {
		height: heightProp,
		labelWidth = 96,
		showGrid = true,
		class: className
	}: BarChartPlotProps = $props();

	const ctx = useBarChart();

	/*
	 * Bars grow out of the baseline with a short stagger the first time the chart
	 * scrolls into view. Each bar is a unit rect placed with translate and scale,
	 * plus a rounded cap that only translates, so value changes animate
	 * transforms alone and the corners never stretch. Categories glide to a new
	 * rank when sorting reorders them; a hidden series collapses into the
	 * baseline while the axis rescales. Reduced motion: no growth, glide or
	 * stagger, values update in place.
	 */

	/** Gutter for value labels (vertical bars), in px. */
	const VALUE_AXIS = 44;
	const PAD = { top: 12, right: 12, bottom: 0 } as const;
	/** Fraction of each category slot the bars occupy. */
	const FILL = 0.7;
	const GAP = 3;
	const MAX_BAR = 32;
	const MAX_STACK = 56;
	const RADIUS = 4;
	// Collapsing to an exact zero scale can leave a hairline in some browsers.
	const NONE_LEN = 0.0001;

	const clipId = untrack(() => `beui-bar-clip-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	const measured = useElementWidth(() => rootEl);
	const width = $derived(measured.width);
	const inViewHook = useInView(() => rootEl, { once: true, amount: 0.3 });
	const inView = $derived(inViewHook.current);

	let intro = $state(true);
	$effect(() => {
		if (!inView) return;
		const timer = setTimeout(() => (intro = false), 900);
		return () => clearTimeout(timer);
	});

	const n = $derived(ctx.categories.length);
	const vertical = $derived(ctx.orientation === 'vertical');
	const plotHeight = $derived(heightProp ?? (vertical ? 288 : Math.max(160, n * 36)));

	// Band axis runs along categories; value axis along magnitudes.
	const bandStart = $derived(vertical ? VALUE_AXIS : 0);
	const bandLength = $derived(vertical ? Math.max(0, width - VALUE_AXIS - PAD.right) : plotHeight);
	const valueStart = $derived(vertical ? plotHeight - PAD.bottom : labelWidth);
	const valueLength = $derived(
		vertical
			? plotHeight - PAD.top - PAD.bottom
			: Math.max(0, width - labelWidth - PAD.right * 2)
	);
	const slot = $derived(n > 0 ? bandLength / n : 0);
	function scaleValue(value: number) {
		return (value / (ctx.domain.max || 1)) * valueLength;
	}
	/** Value to px along the value axis, for gridlines and tick labels. */
	function valueAt(value: number) {
		return vertical ? valueStart - scaleValue(value) : valueStart + scaleValue(value);
	}

	const k = $derived(Math.max(1, ctx.visibleRows.length));
	const grouped = $derived(ctx.layout === 'grouped');
	const thickness = $derived(
		grouped
			? Math.max(1, Math.min(MAX_BAR, (slot * FILL - (k - 1) * GAP) / k))
			: Math.max(1, Math.min(MAX_STACK, slot * FILL))
	);
	const groupThickness = $derived(grouped ? k * thickness + (k - 1) * GAP : thickness);
	const radius = $derived(Math.min(RADIUS, thickness / 2));
	const revealed = $derived(inView || ctx.reduce);
	const activeRank = $derived(ctx.activeIndex >= 0 ? ctx.order.indexOf(ctx.activeIndex) : -1);
	const stride = $derived(labelStride(n, bandLength, vertical ? 56 : 18));

	$effect(() => {
		ctx.setGeometry({
			width: vertical ? bandLength : valueLength,
			height: vertical ? valueLength : bandLength
		});
	});

	// Per-category bar descriptors, in visual order. Stack accumulation and
	// grouped offsets follow the React original exactly.
	const groups = $derived.by(() => {
		const revealedNow = revealed;
		const delayNow = intro && !ctx.reduce;
		return ctx.order.map((categoryIndex, rank) => {
			const category = ctx.categories[categoryIndex];
			const delay = delayNow ? Math.min(rank * 0.035, 0.4) : 0;
			const position = bandStart + rank * slot;
			let stack = 0;
			let visibleSlot = 0;
			const topRow = [...ctx.visibleRows]
				.reverse()
				.find((row) => (row.values[categoryIndex] ?? 0) > 0);
			const bars: BarDatum[] = ctx.rows.map((row) => {
				const isHidden = ctx.hidden.includes(row.id);
				const value = isHidden ? 0 : (row.values[categoryIndex] ?? 0);
				const length = revealedNow ? scaleValue(value) : 0;
				const start = grouped || !revealedNow ? 0 : scaleValue(stack);
				const offset =
					(slot - groupThickness) / 2 +
					(grouped ? (isHidden ? (k - 1) / 2 : visibleSlot) * (thickness + GAP) : 0);
				if (!isHidden) {
					stack += value;
					visibleSlot++;
				}
				const capped = grouped || row.id === topRow?.id;
				const inset = capped ? radius : 0;
				const bodyLength = Math.max(NONE_LEN, length - inset);
				const shown = value > 0 && !isHidden;
				const opacity = ctx.highlight !== null && ctx.highlight !== row.id ? 0.25 : 1;
				return {
					rowId: row.id,
					color: row.color,
					thickness,
					radius,
					capped,
					cross: offset,
					bodyMain: vertical ? valueStart - (start + length) + inset : valueStart + start,
					end: vertical
						? valueStart - (start + length)
						: valueStart + start + length,
					length: bodyLength,
					inset,
					shown,
					opacity,
					delay
				};
			});
			return { category, position, bars };
		});
	});

	// A soft band behind the inspected category, gliding between slots.
	const bandOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const bandX = new Spring<number>(untrack(() => bandStart), bandOpts);
	const bandY = new Spring<number>(untrack(() => PAD.top), bandOpts);
	const bandOpacity = new Tween(0, { duration: 100, easing: easeOut });
	$effect(() => {
		const tx = vertical ? bandStart + Math.max(activeRank, 0) * slot : valueStart;
		const ty = vertical ? PAD.top : Math.max(activeRank, 0) * slot;
		if (ctx.touching || ctx.reduce) {
			void bandX.set(tx, { instant: true });
			void bandY.set(ty, { instant: true });
		} else {
			bandX.target = tx;
			bandY.target = ty;
		}
		void bandOpacity.set(ctx.open && activeRank >= 0 ? 0.05 : 0, {
			duration: 100,
			easing: easeOut
		});
	});

	let plotOverlayEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.setPlotEl(plotOverlayEl);
	});
</script>

{#if !n || !ctx.rows.length}
	<!-- Same wrapper shape as the plot below, so the measured node survives
	     until data arrives; the width and in-view hooks attach only once. -->
	<div class={cn('min-w-0 select-none', className)}>
		<div bind:this={rootEl} class="relative w-full" style="height: {plotHeight}px">
			<p class="flex h-full items-center justify-center text-sm text-muted-foreground">
				{ctx.xy('noData')}
			</p>
		</div>
	</div>
{:else}
	<div class={cn('min-w-0 select-none', className)}>
		<div bind:this={rootEl} class="relative w-full" style="height: {plotHeight}px">
			{#if width > 0}
				<svg
					aria-hidden="true"
					width={width}
					height={plotHeight}
					class="absolute inset-0 overflow-visible"
				>
					<defs>
						<clipPath id={clipId}>
							<!-- Caps of short bars would poke through the baseline. -->
							{#if vertical}
								<rect x={0} y={-16} width={width} height={valueStart + 16} />
							{:else}
								<rect x={valueStart} y={0} width={width} height={plotHeight} />
							{/if}
						</clipPath>
					</defs>
					{#if showGrid}
						<XYGridLines
							ticks={ctx.domain.ticks}
							position={valueAt}
							axis={vertical ? 'y' : 'x'}
							from={vertical ? bandStart : 0}
							to={vertical ? bandStart + bandLength : plotHeight}
							reduce={ctx.reduce}
						/>
					{/if}
					<rect
						x={0}
						y={0}
						width={vertical ? slot : valueLength + PAD.right}
						height={vertical ? valueLength : slot}
						rx={4}
						fill="currentColor"
						class="text-foreground"
						style="transform: translate({bandX.current}px, {bandY.current}px); opacity: {bandOpacity.current}"
					/>
					<g clip-path="url(#{clipId})">
						{#each groups as group (group.category)}
							<BarGroup
								position={group.position}
								{vertical}
								bars={group.bars}
								reduce={ctx.reduce}
							/>
						{/each}
					</g>
				</svg>
				{#if vertical}
					<XYTickLabels
						ticks={ctx.domain.ticks}
						position={valueAt}
						axis="y"
						format={ctx.formatTick}
						reduce={ctx.reduce}
						offset={VALUE_AXIS}
					/>
				{:else}
					{#each ctx.order as categoryIndex, rank (ctx.categories[categoryIndex])}
						<CategoryLabel
							text={ctx.categories[categoryIndex]}
							mode="side"
							position={rank * slot}
							width={labelWidth}
							lineHeight={slot}
							invisible={rank % stride !== 0}
							reduce={ctx.reduce}
						/>
					{/each}
				{/if}
			{/if}
			<div
				bind:this={plotOverlayEl}
				class="absolute rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
				style={vertical
					? `left: ${bandStart}px; width: ${bandLength}px; top: ${PAD.top}px; bottom: ${PAD.bottom}px`
					: `left: ${valueStart}px; width: ${valueLength}px; top: 0px; height: ${bandLength}px`}
			>
				<XYInspector
					count={n}
					activeIndex={activeRank}
					onActive={(rank) => ctx.setActive(ctx.categories[ctx.order[rank]])}
					label={ctx.t('inspect', { label: ctx.label })}
					valueText={(rank) => {
						const i = ctx.order[rank];
						return [
							ctx.categories[i],
							...ctx.visibleRows.map((row) => {
								const value = row.values[i];
								return ctx.xy('seriesValue', {
									name: row.name,
									value: value === null ? ctx.xy('missing') : ctx.formatValue(value)
								});
							}),
							...(ctx.layout === 'stacked' && ctx.visibleRows.length > 1
								? [ctx.xy('totalValue', { value: ctx.formatValue(ctx.totals[i]) })]
								: [])
						].join('. ');
					}}
					mode="band"
					orientation={vertical ? 'horizontal' : 'vertical'}
					open={ctx.open}
					setOpen={ctx.setOpen}
					onTouchChange={ctx.setTouching}
					tooltipId={ctx.tooltipId}
					canHover={ctx.canHover}
					class="inset-0 size-full"
				/>
			</div>
		</div>
		<div aria-hidden="true" class="relative mt-2 h-4">
			{#if width > 0}
				{#if vertical}
					{#each ctx.order as categoryIndex, rank (ctx.categories[categoryIndex])}
						<CategoryLabel
							text={ctx.categories[categoryIndex]}
							mode="bottom"
							position={bandStart + (rank + 0.5) * slot - (slot * stride) / 2}
							width={slot * stride}
							invisible={rank % stride !== 0}
							reduce={ctx.reduce}
						/>
					{/each}
				{:else}
					<XYTickLabels
						ticks={ctx.domain.ticks}
						position={valueAt}
						axis="x"
						format={ctx.formatTick}
						reduce={ctx.reduce}
						offset={0}
					/>
				{/if}
			{/if}
		</div>
	</div>
{/if}
