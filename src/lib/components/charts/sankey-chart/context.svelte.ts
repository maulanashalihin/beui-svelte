import { getContext } from 'svelte';
import type { useRowCursor } from '../../../hooks/use-row-cursor.svelte';
import type { SankeyChartMessages } from './messages';
import type { PlacedLink, PlacedNode } from './model';

export type SankeyActive = { type: 'node'; node: PlacedNode } | { type: 'link'; link: PlacedLink };

export interface SankeyContextValue {
	nodes: PlacedNode[];
	links: PlacedLink[];
	columns: number;
	step: number;
	nodeWidth: number;
	size: { width: number; height: number };
	setSize: (size: { width: number; height: number }) => void;
	resized: boolean;
	label: string;
	t: (key: keyof SankeyChartMessages, values?: Record<string, string | number>) => string;
	formatValue: (value: number) => string;
	active: SankeyActive | null;
	setActive: (id: string | null) => void;
	cursor: ReturnType<typeof useRowCursor>;
	tooltipOpen: boolean;
	setTooltipOpen: (open: boolean) => void;
	tooltipId: string;
	gradientId: string;
	plotEl: HTMLElement | null;
	buttons: Map<string, HTMLButtonElement>;
	registerButton: (id: string, element: HTMLButtonElement | null) => void;
	empty: string | null;
	reduce: boolean;
	canHover: boolean;
}

export const SANKEY_KEY = 'beui-sankey-chart';

export function getSankeyChart(component = 'SankeyChart'): SankeyContextValue {
	const ctx = getContext<SankeyContextValue>(SANKEY_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside SankeyChart.`);
	return ctx;
}

/** Whether a node or link is part of what is highlighted. */
export function emphasis(active: SankeyActive | null) {
	const node = (n: PlacedNode) => {
		if (!active) return true;
		if (active.type === 'link') return active.link.source === n || active.link.target === n;
		if (active.node === n) return true;
		return false;
	};
	const link = (l: PlacedLink) => {
		if (!active) return true;
		if (active.type === 'link') return active.link === l;
		return l.source === active.node || l.target === active.node;
	};
	return { node, link };
}
