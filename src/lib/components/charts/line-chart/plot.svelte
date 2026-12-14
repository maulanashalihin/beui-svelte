<script lang="ts" module>
	export interface LineChartPlotProps {
		/** Plot height in px, excluding the category labels. Default: 288 */
		height?: number;
		/** Stroke width of each line, in px. Default: 2 */
		strokeWidth?: number;
		/** Draw horizontal grid lines at the value ticks. Default: true */
		showGrid?: boolean;
		/** Fade lines and fills out toward the left and right edges of the plot. Default: true */
		fadeEdges?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import TextShimmer from '../../motion/text-shimmer.svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import { easeOut } from '../../../easing';
	import { useInView } from '../../../hooks/use-in-view.svelte';
	import { cn } from '../../../utils';
	import XYGridLines from '../xy/axis.svelte';
	import XYInspector from '../xy/inspector.svelte';
	import { labelStride } from '../xy/scale';
	import XYTickLabels from '../xy/tick-labels.svelte';
	import { useAnimatedPoints, type XYPointTarget } from '../xy/use-points.svelte';
	import { useElementWidth } from '../xy/use-width.svelte';
	import ActiveDot from './active-dot.svelte';
	import { useLineChart } from './context.svelte';
	import Placeholder from './placeholder.svelte';
	import Series from './series.svelte';

	let {
		height = 288,
		strokeWidth = 2,
		showGrid = true,
		fadeEdges = true,
		class: className
	}: LineChartPlotProps = $props();

	const ctx = useLineChart();

	/*
	 * Lines draw in left to right through a clip the first time the chart scrolls
	 * into view, and fade out at both ends of the plot. Every sample is a pair of
	 * springs keyed by series and category, so new data, a hidden series or a
	 * rescaled axis morph the lines, fills and dots together; a resize snaps.
	 *
	 * Inspecting glides a crosshair that fades toward its ends, haloed dots, and a
	 * pill on the category axis that rolls to the new label while the labels it
	 * would cover step aside. Everything right of the crosshair recedes, so the
	 * line reads "up to here".
	 *
	 * While loading, a placeholder line breathes under a travelling highlight.
	 * When data arrives it fades away and the real lines draw in.
	 *
	 * Reduced motion: no draw-in, springs, roll or travelling highlight; values
	 * update in place and the placeholder only pulses its opacity.
	 */

	/** Left gutter for value labels, in px. */
	const AXIS = 44;
	const PAD = { top: 12, right: 16, bottom: 8 } as const;
	const BASELINE = 'baseline';
	/** Category labels closer than this to the inspected one hide behind its pill, in px. */
	const PILL_CLEAR = 40;
	/** How much the line right of the crosshair recedes (mask darkness, 0 to 1). */
	const RECEDE = 0.6;
	const pointKey = (series: string, category: string) => JSON.stringify([series, category]);

	let rootEl = $state<HTMLDivElement | null>(null);
	const measured = useElementWidth(() => rootEl);
	const width = $derived(measured.width);
	const inViewHook = useInView(() => rootEl, { once: true, amount: 0.3 });
	const inView = $derived(inViewHook.current);

	const baseId = untrack(() => `beui-line-${Math.random().toString(36).slice(2, 10)}`);
	const ids = {
		clip: `${baseId}-clip`,
		mask: `${baseId}-mask`,
		edges: `${baseId}-edges`,
		crosshair: `${baseId}-crosshair`,
		pulse: `${baseId}-pulse`,
		band: `${baseId}-band`
	};

	const n = $derived(ctx.categories.length);
	const plotWidth = $derived(Math.max(0, width - AXIS - PAD.right));
	const innerHeight = $derived(height - PAD.top - PAD.bottom);
	function xAt(i: number) {
		return AXIS + (n === 1 ? plotWidth / 2 : (i / (n - 1)) * plotWidth);
	}
	function yAt(value: number) {
		return PAD.top + ((ctx.domain.max - value) / (ctx.domain.max - ctx.domain.min || 1)) * innerHeight;
	}
	const baselineY = $derived(yAt(Math.min(ctx.domain.max, Math.max(ctx.domain.min, 0))));

	$effect(() => {
		ctx.setGeometry({ width: plotWidth, height: innerHeight });
	});

	const targets = $derived.by<XYPointTarget[]>(() => {
		const out: XYPointTarget[] = [];
		if (width > 0) {
			out.push({ key: BASELINE, x: 0, y: baselineY });
			for (const row of ctx.rows)
				row.values.forEach((value, i) => {
					if (value !== null)
						out.push({ key: pointKey(row.id, ctx.categories[i]), x: xAt(i), y: yAt(value) });
				});
		}
		return out;
	});
	const animated = useAnimatedPoints(
		() => targets,
		() => ctx.reduce,
		() => width
	);
	const baselinePoint = $derived(animated.points.get(BASELINE) ?? null);

	const active = $derived(ctx.activeIndex >= 0 && !ctx.loading ? ctx.activeIndex : null);
	const inspecting = $derived(ctx.open && active !== null);
	const activeValues = $derived.by(() => {
		if (active === null) return [];
		return ctx.visibleRows.flatMap((row) => {
			const value = row.values[active];
			return value === null ? [] : [{ row, value }];
		});
	});
	const stride = $derived(labelStride(n, plotWidth, 64));

	// Roll the pill's label up when moving right and down when moving left.
	let lastSeenActive: number | null = untrack(() => active);
	let lastDir = 1;
	const rollDir = $derived.by(() => {
		const current = active;
		if (current !== null && lastSeenActive !== null && current !== lastSeenActive) {
			lastDir = current < lastSeenActive ? -1 : 1;
		}
		lastSeenActive = current;
		return lastDir;
	});

	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const crossX = $derived(active === null ? AXIS : xAt(active));
	const crossSpring = new Spring(untrack(() => crossX), layoutOpts);
	const recedeOpacity = new Tween(0, { duration: 180, easing: easeOut });
	$effect(() => {
		const next = crossX;
		if (ctx.reduce || ctx.touching) void crossSpring.set(next, { instant: true });
		else crossSpring.target = next;
	});
	$effect(() => {
		void recedeOpacity.set(inspecting && active !== null ? RECEDE : 0, {
			duration: 180,
			easing: easeOut
		});
	});

	const revealed = $derived((inView || ctx.reduce) && !ctx.loading);
	const fade = $derived(plotWidth > 0 ? Math.min(32, plotWidth * 0.08) / plotWidth : 0);
	const clipScale = new Tween(untrack(() => (ctx.reduce ? 1 : 0)), { duration: 0 });
	$effect(() => {
		if (revealed) {
			void clipScale.set(1, { duration: 700, easing: easeOut, delay: 120 });
		} else {
			// Wait for the placeholder to leave before drawing in, and
			// collapse only after the lines have faded on the way back.
			void clipScale.set(0, { duration: 0, delay: 160 });
		}
	});

	let overlayEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.setOverlayEl(overlayEl);
	});

	function fadeOnce(
		_node: Element,
		params: { duration: number }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: params.duration,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}`
		};
	}

	function riseOut(
		_node: Element,
		_params: { duration: number }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: 180,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}; transform: translateY(${(1 - t) * (ctx.reduce ? 0 : 8)}px)`
		};
	}

	function rollIn(
		_node: Element,
		params: { dir: number }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: ctx.reduce ? 120 : 220,
			easing: easeOut,
			css: (t: number) =>
				`transform: translateY(${(1 - t) * params.dir * 10}px); opacity: ${t}`
		};
	}
	function rollOut(
		_node: Element,
		params: { dir: number }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: ctx.reduce ? 120 : 180,
			easing: easeOut,
			css: (t: number) =>
				`transform: translateY(${-(1 - t) * params.dir * 10}px); opacity: ${t}`
		};
	}
</script>

{#if (!n || !ctx.rows.length) && !ctx.loading}
	<!-- Same wrapper shape as the plot below, so the measured node survives
	     until data arrives; the width and in-view hooks attach only once. -->
	<div class={cn('min-w-0 select-none', className)}>
		<div bind:this={rootEl} class="relative w-full" style="height: {height}px">
			<p class="flex h-full items-center justify-center text-sm text-muted-foreground">
				{ctx.xy('noData')}
			</p>
		</div>
	</div>
{:else}
	<div class={cn('min-w-0 select-none', className)}>
		<div bind:this={rootEl} class="relative w-full" style="height: {height}px">
			{#if width > 0}
				<svg
					aria-hidden="true"
					width={width}
					height={height}
					class="absolute inset-0 overflow-visible"
				>
					<defs>
						<clipPath id={ids.clip}>
							<rect
								x={0}
								y={-16}
								width={width}
								height={height + 32}
								style="transform: scaleX({clipScale.current}); transform-origin: 0 0"
							/>
						</clipPath>
						<linearGradient
							id={ids.edges}
							gradientUnits="userSpaceOnUse"
							x1={AXIS}
							x2={AXIS + plotWidth}
							y1={0}
							y2={0}
						>
							<stop offset={0} stop-color="white" stop-opacity={fadeEdges ? 0 : 1} />
							<stop offset={fade} stop-color="white" />
							<stop offset={1 - fade} stop-color="white" />
							<stop offset={1} stop-color="white" stop-opacity={fadeEdges ? 0 : 1} />
						</linearGradient>
						<mask
							id={ids.mask}
							maskUnits="userSpaceOnUse"
							x={0}
							y={-16}
							width={width}
							height={height + 32}
						>
							<rect
								x={0}
								y={-16}
								width={width}
								height={height + 32}
								fill="url(#{ids.edges})"
							/>
							<rect
								x={0}
								y={-16}
								width={width}
								height={height + 32}
								fill="black"
								style="transform: translateX({crossSpring.current}px); opacity: {recedeOpacity.current}"
							/>
						</mask>
						<linearGradient
							id={ids.crosshair}
							gradientUnits="userSpaceOnUse"
							x1={0}
							x2={0}
							y1={PAD.top}
							y2={height - PAD.bottom}
						>
							<stop offset={0} stop-color="var(--foreground)" stop-opacity={0} />
							<stop offset={0.25} stop-color="var(--foreground)" stop-opacity={0.35} />
							<stop offset={0.75} stop-color="var(--foreground)" stop-opacity={0.35} />
							<stop offset={1} stop-color="var(--foreground)" stop-opacity={0} />
						</linearGradient>
					</defs>
					{#if showGrid}
						<XYGridLines
							ticks={ctx.domain.ticks}
							position={yAt}
							axis="y"
							from={AXIS}
							to={AXIS + plotWidth}
							reduce={ctx.reduce}
						/>
					{/if}
					{#if baselinePoint}
						<g mask="url(#{ids.mask})">
							<g
								clip-path="url(#{ids.clip})"
								style="opacity: {ctx.loading ? 0 : 1}; transition: opacity 150ms {EASE_OUT_CSS}"
							>
								{#each ctx.rows as row (row.id)}
									<Series
										{row}
										points={row.values.map((value, i) =>
											value === null
												? null
												: (animated.points.get(pointKey(row.id, ctx.categories[i])) ?? null)
										)}
										baseline={baselinePoint}
										curve={ctx.curve}
										area={ctx.variant === 'area'}
										fillOpacity={ctx.rows.length > 1 ? 0.14 : 0.28}
										{strokeWidth}
										hidden={ctx.hidden.includes(row.id)}
										dimmed={ctx.highlight !== null && ctx.highlight !== row.id}
									/>
								{/each}
							</g>
						</g>
					{/if}
					{#if ctx.loading}
						<Placeholder
							ids={{ pulse: ids.pulse, band: ids.band, mask: ids.mask }}
							left={AXIS}
							width={plotWidth}
							top={PAD.top}
							height={innerHeight}
							{strokeWidth}
							reduce={ctx.reduce}
						/>
					{/if}
					{#if inspecting && active !== null}
						<line
							y1={PAD.top}
							y2={height - PAD.bottom}
							x1={0}
							x2={0}
							stroke="url(#{ids.crosshair})"
							style="transform: translateX({crossSpring.current}px)"
							in:fadeOnce={{ duration: 120 }}
						/>
						{#each activeValues as av (av.row.id)}
							<ActiveDot
								x={xAt(active)}
								y={yAt(av.value)}
								color={av.row.color}
								instant={ctx.reduce || ctx.touching}
							/>
						{/each}
					{/if}
				</svg>
				<div
					class="pointer-events-none absolute inset-0"
					style="opacity: {ctx.loading ? 0 : 1}; transition: opacity 150ms {EASE_OUT_CSS}"
				>
					<XYTickLabels
						ticks={ctx.domain.ticks}
						position={yAt}
						axis="y"
						format={ctx.formatTick}
						reduce={ctx.reduce}
						offset={AXIS}
					/>
				</div>
			{/if}
			{#if ctx.loading}
				<output
					class="pointer-events-none absolute flex items-center justify-center text-xs text-muted-foreground"
					style="left: {AXIS}px; right: {PAD.right}px; top: {PAD.top}px; bottom: {PAD.bottom}px"
					in:fadeOnce={{ duration: 200 }}
					out:riseOut={{ duration: 180 }}
				>
					{#if ctx.loadingLabel}
						<TextShimmer>{ctx.loadingLabel}</TextShimmer>
					{:else}
						<span class="sr-only">{ctx.t('loadingStatus')}</span>
					{/if}
				</output>
			{/if}
			<div
				bind:this={overlayEl}
				class="absolute rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
				style="left: {AXIS}px; right: {PAD.right}px; top: {PAD.top}px; bottom: {PAD.bottom}px"
			>
				{#if !ctx.loading}
					<XYInspector
						count={n}
						activeIndex={ctx.activeIndex}
						onActive={(i) => ctx.setActive(ctx.categories[i])}
						label={ctx.t('inspect', { label: ctx.label })}
						valueText={(i) =>
							[
								ctx.categories[i],
								...ctx.visibleRows.map((row) => {
									const value = row.values[i];
									return ctx.xy('seriesValue', {
										name: row.name,
										value: value === null ? ctx.xy('missing') : ctx.formatValue(value)
									});
								})
							].join('. ')}
						mode="point"
						open={ctx.open}
						setOpen={ctx.setOpen}
						onTouchChange={ctx.setTouching}
						tooltipId={ctx.tooltipId}
						canHover={ctx.canHover}
						class="inset-0 size-full"
					/>
				{/if}
			</div>
		</div>
		<div
			aria-hidden="true"
			class="relative mt-2 h-5"
			style="opacity: {ctx.loading ? 0 : 1}; transition: opacity 150ms {EASE_OUT_CSS}"
		>
			{#if width > 0}
				{#each ctx.categories as category, i (category)}
					{#if (n - 1 - i) % stride === 0}
						<span
							class="absolute top-0.5 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground transition-opacity duration-150"
							style="left: {xAt(i)}px; opacity: {inspecting && Math.abs(xAt(i) - crossX) < PILL_CLEAR
								? 0
								: 1}"
						>
							{category}
						</span>
					{/if}
				{/each}
			{/if}
			{#if inspecting && active !== null}
				<div
					class="pointer-events-none absolute top-0 left-0"
					style="transform: translateX({crossSpring.current}px)"
					in:fadeOnce={{ duration: 120 }}
					out:fadeOnce={{ duration: 100 }}
				>
					<span
						class="block -translate-x-1/2 overflow-hidden rounded-full bg-primary px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap text-primary-foreground"
					>
						{#key ctx.categories[active]}
							<span
								class="block"
								in:rollIn={{ dir: rollDir }}
								out:rollOut={{ dir: rollDir }}
							>
								{ctx.categories[active]}
							</span>
						{/key}
					</span>
				</div>
			{/if}
		</div>
	</div>
{/if}
