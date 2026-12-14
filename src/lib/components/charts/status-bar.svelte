<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { StatusBarDatum, StatusBarStatus } from './status-bar/context.svelte';
	import { statusBarMessages as statusDefaults } from './status-bar/messages';
	import type { StatusBarMessages } from './status-bar/messages';

	export { statusDefaults as statusBarMessages };
	export type { StatusBarMessages };
	export type { StatusBarDatum, StatusBarStatus };
	export { STATUS_BAR_STATUSES } from './status-bar/context.svelte';
	export type { StatusBarLegendProps } from './status-bar/legend.svelte';
	export type { StatusBarPlotProps } from './status-bar/plot.svelte';
	export type { StatusBarTooltipData, StatusBarTooltipProps } from './status-bar/tooltip.svelte';

	export interface StatusBarProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Observations in display order. The chart never generates or aggregates data. */
		data: readonly StatusBarDatum[];
		/** Override the default status labels and colors, or define your own states. */
		statuses?: readonly StatusBarStatus[];
		/** Accessible name for the chart. Default: "Status history" */
		label?: string;
		/** Id of the inspected period, for controlled use (`bind:activeId` supported). Null clears it. */
		activeId?: string | null;
		/** The initial inspected period id when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the period id, or null, when the inspected period changes. */
		onActiveChange?: (id: string | null) => void;
		/** Override any built-in string, including the default status labels. */
		labels?: Partial<StatusBarMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { useInspection } from './xy/use-inspection.svelte';
	import { STATUS_BAR_KEY, STATUS_BAR_STATUSES as defaultStatuses } from './status-bar/context.svelte';
	import StatusBarLegend from './status-bar/legend.svelte';
	import StatusBarPlot from './status-bar/plot.svelte';
	import StatusBarTooltip from './status-bar/tooltip.svelte';

	let {
		data,
		statuses: customStatuses,
		label: customLabel,
		activeId: activeProp = $bindable(),
		defaultActiveId,
		onActiveChange,
		labels,
		children,
		class: className,
		...rest
	}: StatusBarProps = $props();

	const t = useMessages('statusBar', statusDefaults, () => labels);
	const reduceHook = useReducedMotion();
	const canHoverHook = useHoverCapable();

	const chartLabel = $derived(customLabel ?? t('label'));
	// Only the built-in states translate; consumer-defined statuses keep their own labels.
	const statuses = $derived(
		customStatuses ??
			defaultStatuses.map((status) => ({
				...status,
				// Built-in status ids double as message keys.
				label: t(status.id as keyof StatusBarMessages)
			}))
	);
	const rows = $derived.by(() => {
		const states = new Map<string, StatusBarStatus>();
		for (const status of statuses) {
			if (states.has(status.id)) throw new Error(`StatusBar: duplicate status ID "${status.id}".`);
			states.set(status.id, status);
		}
		const ids = new Set<string>();
		return data.map((datum) => {
			if (ids.has(datum.id)) throw new Error(`StatusBar: duplicate period ID "${datum.id}".`);
			ids.add(datum.id);
			const status = states.get(datum.status);
			if (!status) throw new Error(`StatusBar: define the status "${datum.status}" in statuses.`);
			return { datum, status };
		});
	});

	function handleActiveChange(id: string | null) {
		if (activeProp !== undefined) activeProp = id;
		onActiveChange?.(id);
	}
	const inspection = useInspection({
		ids: () => rows.map(({ datum }) => datum.id),
		activeId: () => activeProp,
		defaultActiveId: untrack(() => defaultActiveId ?? null),
		onActiveChange: handleActiveChange
	});
	const active = $derived(rows[inspection.activeIndex] ?? null);

	let plotEl = $state<HTMLElement | null>(null);
	let geometry = $state({ width: 0, height: 44 });

	const ctx = $state(
		untrack(() => ({
			get rows() {
				return rows;
			},
			get statuses() {
				return statuses;
			},
			get label() {
				return chartLabel;
			},
			t,
			get active() {
				return active;
			},
			get activeIndex() {
				return inspection.activeIndex;
			},
			setActive: inspection.setActive,
			get plotEl() {
				return plotEl;
			},
			setPlotEl: (el: HTMLElement | null) => {
				plotEl = el;
			},
			get geometry() {
				return geometry;
			},
			setGeometry: (next: { width: number; height: number }) => {
				if (geometry.width !== next.width || geometry.height !== next.height) geometry = next;
			},
			tooltipId: inspection.tooltipId,
			get tooltipOpen() {
				return inspection.open;
			},
			setTooltipOpen: inspection.setOpen,
			get reduce() {
				return reduceHook.current;
			},
			get canHover() {
				return canHoverHook.current;
			}
		}))
	);
	setContext(STATUS_BAR_KEY, ctx);
</script>

<!-- Compose Plot, Tooltip, and Legend, or omit children for the complete chart. -->
<section
	aria-label={ctx.label}
	{...rest}
	data-slot="status-bar"
	class={cn('min-w-0 w-full space-y-3', className)}
>
	{#if children}
		{@render children()}
	{:else}
		<StatusBarPlot />
		<StatusBarTooltip />
		<StatusBarLegend />
	{/if}
	<!-- Color is never the only way to read the history. The complete data
	     stays available to screen readers without dozens of tab stops. -->
	<div class="sr-only">
		<table>
			<caption>{ctx.t('tableCaption', { label: ctx.label })}</caption>
			<thead>
				<tr>
					<th scope="col">{ctx.t('period')}</th>
					<th scope="col">{ctx.t('status')}</th>
					<th scope="col">{ctx.t('details')}</th>
				</tr>
			</thead>
			<tbody>
				{#each ctx.rows as entry (entry.datum.id)}
					<tr>
						<th scope="row">{entry.datum.label}</th>
						<td>{entry.status.label}</td>
						<td>{entry.datum.description ?? ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
