<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { sankeyChartMessages, type SankeyChartMessages } from './sankey-chart/messages';
	export type {
		PlacedLink as SankeyPlacedLink,
		PlacedNode as SankeyPlacedNode,
		SankeyLink,
		SankeyNode
	} from './sankey-chart/model';
	export type { SankeyActive } from './sankey-chart/context.svelte';

	export interface SankeyChartProps {
		/** The nodes, each with an id and label. Columns come from the links. */
		nodes: readonly import('./sankey-chart/model').SankeyNode[];
		/** Weighted flows between node ids. Links that would close a loop are left out. */
		links: readonly import('./sankey-chart/model').SankeyLink[];
		/** Accessible name for the chart and its data table. Default: "Sankey chart" */
		label?: string;
		/** Formats values in node labels, the tooltip and the data table. */
		formatValue?: (value: number) => string;
		/** Palette for nodes without their own color, in node order. */
		colors?: readonly string[];
		/** Node bar width in px. */
		nodeWidth?: number;
		/** Space between nodes in a column, in px. */
		nodePadding?: number;
		/** Highlighted node or link id. Controlled (`bind:activeId`). Link ids default to `source:target`. */
		activeId?: string | null;
		/** Initially highlighted node or link id when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the node or link id, or null, when the highlight changes. */
		onActiveChange?: (id: string | null) => void;
		/** Override any built-in string. */
		labels?: Partial<import('./sankey-chart/messages').SankeyChartMessages>;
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
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { cn } from '../../utils';
	import { useInspection } from './xy/use-inspection.svelte';
	import {
		SANKEY_KEY,
		type SankeyActive,
		type SankeyContextValue
	} from './sankey-chart/context.svelte';
	import { sankeyChartMessages } from './sankey-chart/messages';
	import { cleanSankey, layoutSankey, SANKEY_COLORS } from './sankey-chart/model';
	import SankeyChartPlot from './sankey-chart/plot.svelte';
	import SankeyChartTooltip from './sankey-chart/tooltip.svelte';

	const defaultFormat = (value: number) =>
		value.toLocaleString('en-US', { maximumFractionDigits: 2 });

	let {
		nodes,
		links,
		label: customLabel,
		formatValue,
		colors = SANKEY_COLORS,
		nodeWidth = 12,
		nodePadding = 16,
		activeId: activeIdProp = $bindable(),
		defaultActiveId = null,
		onActiveChange,
		labels,
		class: className,
		children
	}: SankeyChartProps = $props();

	const t = useMessages('sankeyChart', sankeyChartMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();
	const labelText = $derived(customLabel ?? t('label'));

	const data = $derived(cleanSankey(nodes, links));

	let warnedKey = '';
	$effect(() => {
		const key = `${data.links.length}/${data.dropped.invalid.length}/${data.dropped.cycle.length}`;
		if (warnedKey === key) return;
		warnedKey = key;
		const { invalid, cycle } = data.dropped;
		if (invalid.length || cycle.length) {
			console.warn(
				`SankeyChart left out ${invalid.length} invalid and ${cycle.length} loop-closing link(s).`,
				{ invalid, cycle }
			);
		}
	});

	let size = $state({ width: 640, height: 320 });
	const sizeKey = $derived(`${size.width}x${size.height}`);
	let settledSize = $state(untrack(() => sizeKey));
	const resized = $derived(settledSize !== sizeKey);
	$effect(() => {
		if (resized) settledSize = sizeKey;
	});

	const layout = $derived(
		layoutSankey(data, {
			width: size.width,
			height: size.height,
			nodeWidth,
			nodePadding,
			colors
		})
	);
	const cursor = useRowCursor(() => layout.nodes, () => '');

	function handleActiveChange(id: string | null) {
		if (activeIdProp !== undefined) activeIdProp = id;
		onActiveChange?.(id);
	}
	const inspection = useInspection({
		ids: () => [...layout.nodes.map((n) => n.id), ...layout.links.map((l) => l.id)],
		activeId: () => activeIdProp,
		defaultActiveId: untrack(() => defaultActiveId),
		onActiveChange: handleActiveChange
	});
	const activeIndex = $derived(inspection.activeIndex);
	const node = $derived(layout.nodes[activeIndex]);
	const link = $derived(
		activeIndex >= layout.nodes.length ? layout.links[activeIndex - layout.nodes.length] : undefined
	);
	const active: SankeyActive | null = $derived(
		node ? { type: 'node', node } : link ? { type: 'link', link } : null
	);

	let buttons = $state(new Map<string, HTMLButtonElement>());
	const gradientId = untrack(() => `sankey-${Math.random().toString(36).slice(2, 10)}`);

	function registerButton(id: string, element: HTMLButtonElement | null) {
		if (element) {
			if (buttons.get(id) !== element) buttons = new Map(buttons).set(id, element);
		} else if (buttons.has(id)) {
			const next = new Map(buttons);
			next.delete(id);
			buttons = next;
		}
	}

	const totals = $derived.by(() => {
		const map = new Map<string, number>();
		for (const l of data.links) map.set(l.source, (map.get(l.source) ?? 0) + l.value);
		return map;
	});
	const incoming = $derived.by(() => {
		const map = new Map<string, number>();
		for (const l of data.links) map.set(l.target, (map.get(l.target) ?? 0) + l.value);
		return map;
	});
	const nodeLabels = $derived(new Map(data.nodes.map((n) => [n.id, n.label])));
	const flows = $derived(
		data.links.map((l) => {
			const sourceValue = Math.max(totals.get(l.source) ?? 0, incoming.get(l.source) ?? 0);
			return {
				id: l.id ?? `${l.source}:${l.target}`,
				source: nodeLabels.get(l.source) ?? l.source,
				target: nodeLabels.get(l.target) ?? l.target,
				value: l.value,
				share: sourceValue ? l.value / sourceValue : 0
			};
		})
	);
	const empty = $derived(!data.links.length ? (nodes.length ? t('noFlows') : t('empty')) : null);

	const ctx: SankeyContextValue = {
		get nodes() {
			return layout.nodes;
		},
		get links() {
			return layout.links;
		},
		get columns() {
			return layout.columns;
		},
		get step() {
			return layout.step;
		},
		get nodeWidth() {
			return nodeWidth;
		},
		get size() {
			return size;
		},
		setSize: (next) => (size = next),
		get resized() {
			return resized;
		},
		get label() {
			return labelText;
		},
		t,
		formatValue: (v) => (formatValue ? formatValue(v) : defaultFormat(v)),
		get active() {
			return active;
		},
		setActive: (id) => inspection.setActive(id),
		cursor,
		get tooltipOpen() {
			return inspection.open;
		},
		setTooltipOpen: (open) => inspection.setOpen(open),
		tooltipId: inspection.tooltipId,
		gradientId,
		get plotEl() {
			return inspection.plotEl;
		},
		set plotEl(el) {
			inspection.setPlotEl(el);
		},
		get buttons() {
			return buttons;
		},
		registerButton,
		get empty() {
			return empty;
		},
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		}
	};
	setContext(SANKEY_KEY, ctx);
</script>

<section
	aria-label={labelText}
	data-slot="sankey-chart"
	class={cn('w-full min-w-0', className)}
>
	{#if children}
		{@render children()}
	{:else}
		<SankeyChartPlot />
		<SankeyChartTooltip />
	{/if}
	<div class="sr-only">
		<table>
			<caption>{t('tableCaption', { label: labelText })}</caption>
			<thead>
				<tr>
					<th scope="col">{t('flow')}</th>
					<th scope="col">{t('value')}</th>
					<th scope="col">{t('shareOfSource')}</th>
				</tr>
			</thead>
			<tbody>
				{#each flows as flow (flow.id)}
					<tr>
						<th scope="row">
							{t('flowRow', { source: flow.source, target: flow.target })}
						</th>
						<td>{formatValue ? formatValue(flow.value) : defaultFormat(flow.value)}</td>
						<td>{flow.share ? `${(flow.share * 100).toFixed(1)}%` : ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
