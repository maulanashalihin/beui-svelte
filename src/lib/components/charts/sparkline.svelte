<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import { xyChartMessages as xyDefaults } from './xy/messages';
	import type { XYChartMessages } from './xy/messages';
	import type { XYCurve } from './xy/path';

	export { xyDefaults as xyChartMessages };
	export type { XYChartMessages, XYCurve };

	/** English defaults. Override per instance with `messages`, or app-wide with `LocaleProvider`. */
	export const sparklineMessages = {
		inspect: '{label}: inspect samples',
		sample: 'Sample {index}',
		sampleValue: '{name}: {value}',
		range: 'from {first} to {last}',
		up: 'up {percent}%',
		down: 'down {percent}%'
	};

	export type SparklineMessages = typeof sparklineMessages;

	const sparkNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

	export interface SparklineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Samples in display order. Missing or non-finite values leave a gap. */
		data: readonly (number | null)[];
		/** Optional sample labels, such as dates, used by the interactive readout. */
		labels?: readonly string[];
		/** Accessible name, such as "Revenue, last 30 days". */
		label: string;
		/** A bare line, or a line over a fading gradient fill. Default: "line" */
		variant?: 'line' | 'area';
		/** How points are joined: smooth, straight or stepped. Default: "monotone" */
		curve?: XYCurve;
		/** Any CSS color. Defaults to the current text color. */
		color?: string;
		/** Height in px. Width follows the container. Default: 32 */
		height?: number;
		/** Line thickness in px. Default: 1.5 */
		strokeWidth?: number;
		/** Show the change from the first to the last sample as a badge. */
		showDelta?: boolean;
		/** Color a fall green and a rise red, for metrics where lower is better, such as error rate. */
		invertDelta?: boolean;
		/** Hover, drag or arrow keys to read individual samples. Adds one tab stop. */
		interactive?: boolean;
		/** Formats values in the readout and accessible summary. Defaults to up to 2 decimals. */
		formatValue?: (value: number) => string;
		/**
		 * Override any built-in string, including the shared `xyChart` ones.
		 * Named `messages` because `labels` already holds the sample labels.
		 */
		messages?: Partial<SparklineMessages & XYChartMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import NumberTicker from '../motion/number-ticker.svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import XYInspector from './xy/inspector.svelte';
	import { areaPath, linePath } from './xy/path';
	import { useAnimatedPoints, type XYPointTarget } from './xy/use-points.svelte';
	import { useElementWidth } from './xy/use-width.svelte';

	let {
		data,
		labels,
		label,
		variant = 'line',
		curve = 'monotone',
		color = 'currentColor',
		height = 32,
		strokeWidth = 1.5,
		showDelta = false,
		invertDelta = false,
		interactive = false,
		formatValue = (value: number) => sparkNumber.format(value),
		messages,
		class: className,
		...rest
	}: SparklineProps = $props();

	const t = useMessages('sparkline', sparklineMessages, () => messages);
	const xy = useMessages('xyChart', xyDefaults, () => messages);
	const reduceHook = useReducedMotion();
	const canHoverHook = useHoverCapable();
	const gradientId = untrack(() => `beui-sparkline-gradient-${Math.random().toString(36).slice(2, 10)}`);
	const tooltipId = untrack(() => `beui-sparkline-tooltip-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	const measured = useElementWidth(() => rootEl);
	const width = $derived(measured.width);

	let activeIndexState = $state<number | null>(null);
	let open = $state(false);
	// Under a finger the readout dot tracks the touch directly instead of gliding.
	let touching = $state(false);

	const values = $derived(
		data.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : null))
	);
	const present = $derived(values.filter((value): value is number => value !== null));
	const active = $derived(
		activeIndexState !== null && activeIndexState < values.length ? activeIndexState : null
	);

	// Fit the data tightly: at this size a zero baseline or rounded bounds would
	// flatten a metric that sits far from zero. The area fills to the bottom edge.
	const lo = $derived(present.length ? Math.min(...present) : 0);
	const hi = $derived(present.length ? Math.max(...present) : 1);
	const range = $derived(hi - lo || 1);
	const n = $derived(values.length);
	const PAD = 3;
	function xAt(i: number) {
		return PAD + (n === 1 ? (width - PAD * 2) / 2 : (i / (n - 1)) * (width - PAD * 2));
	}
	function yAt(value: number) {
		return hi === lo ? height / 2 : PAD + ((hi - value) / range) * (height - PAD * 2);
	}

	const targets = $derived.by<XYPointTarget[]>(() => {
		const out: XYPointTarget[] = [];
		if (width > 0) {
			out.push({ key: 'baseline', x: 0, y: height });
			values.forEach((value, i) => {
				if (value !== null) out.push({ key: String(i), x: xAt(i), y: yAt(value) });
			});
		}
		return out;
	});
	const animated = useAnimatedPoints(
		() => targets,
		() => reduceHook.current,
		() => width
	);

	// Indexed by position: a live sparkline shifts every sample left as it ticks.
	const ordered = $derived(
		values.map((value, i) => (value === null ? null : (animated.points.get(String(i)) ?? null)))
	);
	const baselinePoint = $derived(animated.points.get('baseline') ?? null);

	const lineD = $derived.by(() => {
		if (!baselinePoint) return '';
		const pts = ordered.map((point) =>
			point ? { x: point.x.current, y: point.y.current } : null
		);
		return linePath(pts, curve);
	});
	const fillD = $derived.by(() => {
		if (!baselinePoint) return '';
		const baseY = baselinePoint.y.current;
		const pts = ordered.map((point) =>
			point ? { x: point.x.current, y: point.y.current } : null
		);
		return areaPath(pts, baseY, curve);
	});

	const lastIndex = $derived.by(() => {
		for (let i = values.length - 1; i >= 0; i--) if (values[i] !== null) return i;
		return -1;
	});
	const firstIndex = $derived(values.findIndex((value) => value !== null));
	const last = $derived(lastIndex >= 0 ? values[lastIndex] : null);
	const first = $derived(firstIndex >= 0 ? values[firstIndex] : null);
	const delta = $derived(
		first !== null && last !== null && first !== 0 ? ((last - first) / Math.abs(first)) * 100 : null
	);
	const trend = $derived(
		delta === null || Math.abs(delta) < 0.05 ? 'flat' : delta > 0 ? 'up' : 'down'
	);
	const tone = $derived(
		trend === 'flat' ? 'flat' : (trend === 'up') !== invertDelta ? 'good' : 'bad'
	);
	const inspecting = $derived(
		interactive && open && active !== null && values[active] !== null
	);
	const dotIndex = $derived(inspecting ? (active as number) : lastIndex);
	const dotValue = $derived(dotIndex >= 0 ? values[dotIndex] : null);
	function nameAt(i: number) {
		return labels?.[i] ?? t('sample', { index: i + 1 });
	}
	const summary = $derived(
		[
			label,
			first !== null && last !== null
				? t('range', { first: formatValue(first), last: formatValue(last) })
				: xy('missing'),
			delta !== null && trend !== 'flat' ? t(trend, { percent: Math.abs(delta).toFixed(1) }) : null
		]
			.filter(Boolean)
			.join(', ')
	);

	const dotOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const dotX = new Spring(0, dotOpts);
	const dotY = new Spring(0, dotOpts);
	// The dot starts at the end sample (React's `initial={false}`), then morphs.
	let dotPlaced = false;
	$effect(() => {
		const tx = width > 0 && dotIndex >= 0 ? xAt(dotIndex) : 0;
		const ty = width > 0 && dotValue !== null ? yAt(dotValue) : 0;
		const firstPlace = !dotPlaced && width > 0 && dotIndex >= 0;
		if (firstPlace) dotPlaced = true;
		if (firstPlace || reduceHook.current || touching) {
			void dotX.set(tx, { instant: true });
			void dotY.set(ty, { instant: true });
		} else {
			dotX.target = tx;
			dotY.target = ty;
		}
	});
</script>

<div {...rest} data-slot="sparkline" class={cn('inline-flex w-full min-w-0 items-center gap-2', className)}>
	<div bind:this={rootEl} class="relative min-w-0 flex-1" style="height: {height}px; color: {color}">
		<svg
			role="img"
			aria-label={summary}
			width={width || undefined}
			height={height}
			class="absolute inset-0 overflow-visible"
		>
			{#if variant === 'area'}
				<defs>
					<linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
						<stop offset="0%" stop-color="currentColor" stop-opacity={0.3} />
						<stop offset="100%" stop-color="currentColor" stop-opacity={0} />
					</linearGradient>
				</defs>
				<path d={fillD} fill="url(#{gradientId})" />
			{/if}
			<path
				d={lineD}
				fill="none"
				stroke="currentColor"
				stroke-width={strokeWidth}
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			{#if width > 0 && dotValue !== null && dotValue !== undefined}
				<circle
					r={inspecting ? 3.5 : 2.5}
					cx={0}
					cy={0}
					fill="currentColor"
					stroke="var(--background)"
					stroke-width={inspecting ? 2 : 0}
					style="transform: translate({dotX.current}px, {dotY.current}px)"
				/>
			{/if}
		</svg>
		{#if interactive && present.length}
			<div
				class="absolute inset-0 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
			>
				<XYInspector
					count={n}
					activeIndex={active ?? -1}
					onActive={(i) => (activeIndexState = i)}
					label={t('inspect', { label })}
					valueText={(i) => {
						const value = values[i];
						return t('sampleValue', {
							name: nameAt(i),
							value: value === null ? xy('missing') : formatValue(value)
						});
					}}
					mode="point"
					{open}
					setOpen={(next) => (open = next)}
					onTouchChange={(next) => (touching = next)}
					{tooltipId}
					canHover={canHoverHook.current}
					class="inset-0 size-full"
				/>
			</div>
		{/if}
	</div>
	{#if interactive && present.length}
		<span
			id={tooltipId}
			aria-hidden={!inspecting}
			class="shrink-0 text-right text-xs leading-tight tabular-nums"
		>
			<span class="block font-mono">
				{#if dotValue !== null && dotValue !== undefined}
					<NumberTicker
						value={dotValue}
						format={() => formatValue(dotValue as number)}
						startOnView={false}
						duration={0.2}
						stagger={0}
						class="whitespace-pre"
					/>
				{:else}
					{xy('noData')}
				{/if}
			</span>
			<span
				class="block text-[11px] text-muted-foreground"
				style="opacity: {inspecting ? 1 : 0}; transition: opacity 120ms {EASE_OUT_CSS}"
			>
				{inspecting ? nameAt(active as number) : '\u00A0'}
			</span>
		</span>
	{/if}
	{#if showDelta && delta !== null}
		<span
			aria-hidden="true"
			class={cn(
				'shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums',
				tone === 'good' && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
				tone === 'bad' && 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
				tone === 'flat' && 'bg-muted text-muted-foreground'
			)}
		>
			{trend === 'up' ? '+' : trend === 'down' ? '−' : ''}{Math.abs(delta).toFixed(1)}%
		</span>
	{/if}
</div>
