import { getContext } from 'svelte';
import type { StatusBarT } from './messages';

export interface StatusBarDatum {
	/** Stable, unique identity. Keep it when updating a period's status. */
	id: string;
	/** Consumer-formatted period, date, or event label. */
	label: string;
	/** Must match an ID in statuses. */
	status: string;
	/** Extra detail shown in the tooltip under the status, such as an incident note. */
	description?: string;
}

export interface StatusBarStatus {
	/** Unique key that a datum's `status` points to. */
	id: string;
	/** Name shown in the legend and tooltip. */
	label: string;
	/** Any CSS color, including theme variables. */
	color: string;
}

export const STATUS_BAR_STATUSES: readonly StatusBarStatus[] = [
	{ id: 'operational', label: 'Operational', color: '#059669' },
	{ id: 'degraded', label: 'Degraded', color: '#d97706' },
	{ id: 'outage', label: 'Outage', color: '#e11d48' },
	{ id: 'maintenance', label: 'Maintenance', color: '#2563eb' },
	{ id: 'unknown', label: 'No data', color: 'var(--muted-foreground)' }
];

export interface StatusBarRow {
	/** The period datum. */
	datum: StatusBarDatum;
	/** Its resolved status definition. */
	status: StatusBarStatus;
}

export interface StatusBarContextValue {
	/** Observations joined with their status definitions. */
	rows: readonly StatusBarRow[];
	/** Status definitions in legend order. */
	statuses: readonly StatusBarStatus[];
	/** Accessible name for the chart. */
	label: string;
	/** Status-bar message resolver. */
	t: StatusBarT;
	/** The inspected period row, or `null`. */
	active: StatusBarRow | null;
	/** Index of the inspected period, or -1. */
	activeIndex: number;
	/** Inspect a period by id, or clear with `null`. */
	setActive: (id: string | null) => void;
	/** The plot element the tooltip anchors to. */
	plotEl: HTMLElement | null;
	/** Register the plot element. */
	setPlotEl: (el: HTMLElement | null) => void;
	/** Plot size in px (full width × 44px hit area). */
	geometry: { width: number; height: number };
	/** Publish the plot size. */
	setGeometry: (geometry: { width: number; height: number }) => void;
	/** Id of the tooltip element the slider is described by. */
	tooltipId: string;
	/** Whether the tooltip readout is open. */
	tooltipOpen: boolean;
	/** Open or close the tooltip readout. */
	setTooltipOpen: (open: boolean) => void;
	/** Whether the user asked the OS to reduce motion. */
	reduce: boolean;
	/** Whether the device has a true hover (mouse / trackpad). */
	canHover: boolean;
}

export const STATUS_BAR_KEY = 'beui-status-chart';

export function useStatusBar(): StatusBarContextValue {
	const ctx = getContext<StatusBarContextValue>(STATUS_BAR_KEY);
	if (!ctx) throw new Error('Status bar parts must be rendered inside StatusBar.');
	return ctx;
}
