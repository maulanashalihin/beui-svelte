<script lang="ts" module>
	export { priceTargetFanMessages, type PriceTargetFanMessages } from './price-target-fan/messages';
	export type {
		PriceHistoryPoint,
		PriceTarget,
		PriceTargetFanActive,
		PriceTargetFanProps
	} from './price-target-fan/types';
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import type { FanOverlay, FanProj, PriceTargetFanContextValue } from './price-target-fan/context.svelte';
	import { FAN_KEY } from './price-target-fan/context.svelte';
	import PriceTargetFanHeader from './price-target-fan/header.svelte';
	import { priceTargetFanMessages } from './price-target-fan/messages';
	import PriceTargetFanPlot from './price-target-fan/plot.svelte';
	import type {
		PriceHistoryPoint,
		PriceTargetFanActive,
		PriceTargetFanProps
	} from './price-target-fan/types';
	import { EMPTY_HISTORY, fmtScrubDate, H, LOW, MID, PAD, UP, W } from './price-target-fan/utils';

	let {
		label: customLabel,
		current,
		targets,
		dates = {},
		history = EMPTY_HISTORY,
		active: activeProp = $bindable(),
		defaultActive = null,
		onActiveChange,
		labels,
		class: className,
		children
	}: PriceTargetFanProps = $props();

	const t = useMessages('priceTargetFan', priceTargetFanMessages, () => labels);
	const { locale } = useLocale();
	const labelText = $derived(customLabel ?? t('label'));
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();

	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const clipId = `beui-fan-${uid}`;
	const fadeId = `${clipId}-fade`;
	const tooltipId = `beui-fan-tip-${uid}`;

	let svgEl = $state<SVGSVGElement | null>(null);
	let internalActive = $state<PriceTargetFanActive | null>(untrack(() => defaultActive));
	const requestedActive = $derived(activeProp === undefined ? internalActive : activeProp);

	const targetIndex = $derived(
		requestedActive?.type === 'target'
			? targets.findIndex((target) => target.key === requestedActive.key)
			: -1
	);
	const historyIndex = $derived(
		requestedActive?.type === 'history'
			? history.findIndex((point) => point.date === requestedActive.date)
			: -1
	);
	const active = $derived(targetIndex >= 0 || historyIndex >= 0 ? requestedActive : null);
	const hotT = $derived(targetIndex >= 0 ? targetIndex : null);
	const scrub = $derived(historyIndex >= 0 ? historyIndex : null);

	$effect(() => {
		if (requestedActive && !active && activeProp === undefined) internalActive = null;
	});

	function setActive(next: PriceTargetFanActive | null) {
		if (activeProp === undefined) internalActive = next;
		else activeProp = next;
		onActiveChange?.(next);
	}
	const setHotT = (index: number | null) =>
		setActive(index === null ? null : { type: 'target', key: targets[index].key });
	const setScrub = (index: number | null) =>
		setActive(index === null ? null : { type: 'history', date: history[index].date });

	const hist = $derived.by(() => {
		let previous = Number.NEGATIVE_INFINITY;
		return history.map((point) => {
			const time = Date.parse(point.date);
			if (
				!/^\d{4}-\d{2}-\d{2}(?:T.*(?:Z|[+-]\d{2}:\d{2}))?$/.test(point.date) ||
				!Number.isFinite(time) ||
				time <= previous ||
				!Number.isFinite(point.price) ||
				point.price <= 0
			) {
				throw new RangeError(
					'PriceTargetFan history must contain positive prices and ascending, unique ISO dates'
				);
			}
			previous = time;
			return point.price;
		});
	});

	untrack(() => {
	if (
		!Number.isFinite(current) ||
		current <= 0 ||
		targets.length !== 3 ||
		targets.some((target) => !Number.isFinite(target.price) || target.price <= 0) ||
		new Set(targets.map((target) => target.key)).size !== 3
	) {
		throw new RangeError(
			'PriceTargetFan requires a positive current price and three positive targets with unique keys'
		);
	}
	});

	const yLo = $derived(Math.min(current, ...hist, ...targets.map((target) => target.price)));
	const yHi = $derived(Math.max(current, ...hist, ...targets.map((target) => target.price)));
	const yPad = $derived(Math.max((yHi - yLo) * 0.06, 0.5));
	const yMin = $derived(yLo - yPad);
	const yMax = $derived(yHi + yPad);
	const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b);
	const pct = (p: number) => ((p - current) / current) * 100;
	const fmt = (p: number) => `$${p.toFixed(2)}`;

	const geo = $derived.by(() => {
		const histW = (W - PAD.l - PAD.r) * 0.56;
		const nowX = PAD.l + histW;
		const times = history.map((point: PriceHistoryPoint) => Date.parse(point.date));
		const first = times[0] ?? 0;
		const last = times[times.length - 1] ?? first;
		const hx = (i: number) =>
			last === first ? nowX - 12 : PAD.l + ((times[i] - first) / (last - first)) * (histW - 12);
		const nowY = y(current);
		const endX = W - PAD.r;
		const line =
			hist.map((v, i) => `${i === 0 ? 'M' : 'L'}${hx(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') +
			(hist.length ? ` L${nowX},${nowY}` : '');
		const proj: FanProj[] = targets.map((target, i) => {
			const ty = y(target.price);
			const cx = nowX + (endX - nowX) * 0.5;
			const cy = nowY + (ty - nowY) * 0.15;
			const color = target.color ?? [UP, MID, LOW][i];
			return {
				key: target.key,
				price: target.price,
				analysts: target.analysts,
				color,
				ty,
				d: `M${nowX},${nowY} Q${cx},${cy} ${endX},${ty}`,
				cx,
				cy
			};
		});
		return { hx, nowX, nowY, endX, line, proj };
	});

	function onMove(e: PointerEvent) {
		if (!hoverHook.current || e.pointerType === 'touch') return;
		const el = svgEl;
		if (!el) return;
		const r = el.getBoundingClientRect();
		const px = ((e.clientX - r.left) / r.width) * W;
		if (px > geo.nowX + 6) {
			const py = ((e.clientY - r.top) / r.height) * H;
			const tt = Math.min(1, (px - geo.nowX) / (geo.endX - geo.nowX));
			let nearest = 0;
			let best = Number.POSITIVE_INFINITY;
			const ys = geo.proj.map(
				(p) => (1 - tt) * (1 - tt) * geo.nowY + 2 * (1 - tt) * tt * p.cy + tt * tt * p.ty
			);
			ys.forEach((cy, i) => {
				const d = Math.abs(py - cy);
				if (d < best) {
					best = d;
					nearest = i;
				}
			});
			const spread = Math.max(...ys) - Math.min(...ys);
			setHotT(spread < 24 ? null : nearest);
			return;
		}
		if (!hist.length || px > geo.nowX - 6) {
			setActive(null);
			return;
		}
		let nearest = 0;
		for (let i = 1; i < hist.length; i++) {
			if (Math.abs(geo.hx(i) - px) < Math.abs(geo.hx(nearest) - px)) nearest = i;
		}
		setScrub(nearest);
	}

	const overlay: FanOverlay | null = $derived.by(() => {
		if (hotT !== null) {
			const p = geo.proj[hotT];
			const up = p.price >= current;
			return {
				px: geo.endX,
				py: p.ty,
				title: `${t('target', { key: p.key })}${dates.horizon ? ` · ${dates.horizon}` : ''}`,
				metrics: [
					{ label: t('price'), value: fmt(p.price) },
					{ label: t('analysts'), value: String(p.analysts) }
				],
				accent: {
					label: t('vsNow'),
					value: `${up ? '+' : '−'}${Math.abs(pct(p.price)).toFixed(1)}%`,
					color: p.color
				}
			};
		}
		if (scrub !== null) {
			return {
				px: geo.hx(scrub),
				py: y(hist[scrub]),
				title: fmtScrubDate(history[scrub].date, locale),
				metrics: [{ label: t('price'), value: fmt(hist[scrub]) }],
				accent: null
			};
		}
		return null;
	});

	const mean = $derived(targets[1]);
	const head = $derived(
		hotT !== null ? geo.proj[hotT] : { key: mean.key, price: mean.price, color: undefined }
	);
	const headPct = $derived(pct(head.price));

	const gridVals = $derived.by(() => {
		const span = yMax - yMin;
		const mag = 10 ** Math.floor(Math.log10(span / 3.2));
		const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= 4.2) ?? 10 * mag;
		const out: number[] = [];
		for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) out.push(v);
		return { step, out };
	});

	const ctx: PriceTargetFanContextValue = {
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		},
		clipId,
		fadeId,
		get svgEl() {
			return svgEl;
		},
		set svgEl(el) {
			svgEl = el;
		},
		tooltipId,
		get active() {
			return active;
		},
		setActive,
		get scrub() {
			return scrub;
		},
		get hotT() {
			return hotT;
		},
		setHotT,
		setScrub,
		get hist() {
			return hist;
		},
		get history() {
			return history;
		},
		get current() {
			return current;
		},
		get targets() {
			return targets;
		},
		get dates() {
			return dates;
		},
		get label() {
			return labelText;
		},
		get locale() {
			return locale;
		},
		t,
		y,
		pct,
		fmt,
		get geo() {
			return geo;
		},
		get overlay() {
			return overlay;
		},
		get mean() {
			return mean;
		},
		get head() {
			return head;
		},
		get headPct() {
			return headPct;
		},
		get gridVals() {
			return gridVals;
		},
		onMove
	};
	setContext(FAN_KEY, ctx);
</script>

<div class={cn('w-[520px] max-w-full [--ink-l:0.5] dark:[--ink-l:1]', className)}>
	{#if children}
		{@render children()}
	{:else}
		<PriceTargetFanHeader />
		<PriceTargetFanPlot />
	{/if}
</div>
