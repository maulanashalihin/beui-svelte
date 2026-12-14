import { getContext } from 'svelte';
import type { PriceTargetFanMessages } from './messages';
import type { PriceTargetFanActive } from './types';

export interface FanOverlay {
	px: number;
	py: number;
	title: string;
	metrics: { label: string; value: string }[];
	accent: { label: string; value: string; color: string } | null;
}

export interface FanProj {
	key: string;
	price: number;
	analysts: number;
	color: string;
	ty: number;
	d: string;
	cx: number;
	cy: number;
}

export interface PriceTargetFanContextValue {
	reduce: boolean;
	canHover: boolean;
	clipId: string;
	fadeId: string;
	svgEl: SVGSVGElement | null;
	tooltipId: string;
	active: PriceTargetFanActive | null;
	setActive: (active: PriceTargetFanActive | null) => void;
	scrub: number | null;
	hotT: number | null;
	setHotT: (index: number | null) => void;
	setScrub: (index: number | null) => void;
	hist: number[];
	history: { date: string; price: number }[];
	current: number;
	targets: { key: string; price: number; analysts: number; color?: string }[];
	dates: { start?: string; mid?: string; horizon?: string };
	label: string;
	locale: string | undefined;
	t: (key: keyof PriceTargetFanMessages, values?: Record<string, string | number>) => string;
	y: (v: number) => number;
	pct: (p: number) => number;
	fmt: (p: number) => string;
	geo: {
		hx: (i: number) => number;
		nowX: number;
		nowY: number;
		endX: number;
		line: string;
		proj: FanProj[];
	};
	overlay: FanOverlay | null;
	mean: { key: string; price: number; analysts: number; color?: string };
	head: { key: string; price: number; color?: string };
	headPct: number;
	gridVals: { step: number; out: number[] };
	onMove: (e: PointerEvent) => void;
}

export const FAN_KEY = 'beui-price-target-fan';

export function getPriceTargetFan(component = 'PriceTargetFan'): PriceTargetFanContextValue {
	const ctx = getContext<PriceTargetFanContextValue>(FAN_KEY);
	if (!ctx) throw new Error(`${component} parts must be inside PriceTargetFan.`);
	return ctx;
}
