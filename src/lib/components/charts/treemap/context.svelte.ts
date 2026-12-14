import { getContext } from 'svelte';
import type { useRowCursor } from '../../../hooks/use-row-cursor.svelte';
import type { TreemapMessages } from './messages';
import type { buildTreemap, TreemapItem, TreemapTile } from './model';

export type TreemapModel = ReturnType<typeof buildTreemap>;

export interface TreemapContextValue {
	nodes: TreemapModel['nodes'];
	items: TreemapItem[];
	tiles: TreemapTile[];
	size: { width: number; height: number };
	setSize: (size: { width: number; height: number }) => void;
	label: string;
	t: (key: keyof TreemapMessages, values?: Record<string, string | number>) => string;
	formatValue: (value: number) => string;
	active: TreemapTile | null;
	setActive: (id: string | null) => void;
	cursor: ReturnType<typeof useRowCursor>;
	tooltipOpen: boolean;
	setTooltipOpen: (open: boolean) => void;
	plotEl: HTMLElement | null;
	buttons: Map<string, HTMLButtonElement>;
	registerButton: (id: string, node: HTMLButtonElement | null) => void;
	tooltipId: string;
	reduce: boolean;
	canHover: boolean;
}

export const TREEMAP_KEY = 'beui-treemap';

export function getTreemap(component = 'Treemap'): TreemapContextValue {
	const ctx = getContext<TreemapContextValue>(TREEMAP_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside Treemap.`);
	return ctx;
}
