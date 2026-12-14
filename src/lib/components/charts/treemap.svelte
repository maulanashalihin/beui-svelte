<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { treemapMessages, type TreemapMessages } from './treemap/messages';
	export {
		TREEMAP_COLORS,
		type TreemapGroup,
		type TreemapItem,
		type TreemapLeaf,
		type TreemapNode,
		type TreemapTile
	} from './treemap/model';

	export interface TreemapProps {
		/** Flat leaves or nested groups. Tile area uses leaf values; groups sum their descendants. */
		data: readonly import('./treemap/model').TreemapNode[];
		/** Chart name, used as its accessible label and table caption. Default: "Treemap" */
		label?: string;
		/** Formats values in tiles, the tooltip and the legend. Defaults to up to 2 decimals. */
		formatValue?: (value: number) => string;
		/** Top-level palette; nodes can override their inherited color and textColor. */
		colors?: readonly string[];
		/** Tile text color, unless a node sets its own. Default: "#ffffff" */
		textColor?: string;
		/** Id of the inspected tile, or null for none, for controlled use (`bind:activeId`). */
		activeId?: string | null;
		/** Id of the tile inspected at first when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the tile id when inspection moves, or null when it clears. */
		onActiveChange?: (id: string | null) => void;
		/** Override any built-in string. */
		labels?: Partial<import('./treemap/messages').TreemapMessages>;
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
	import { TREEMAP_KEY, type TreemapContextValue } from './treemap/context.svelte';
	import TreemapLegend from './treemap/legend.svelte';
	import { treemapMessages } from './treemap/messages';
	import { buildTreemap, layoutTreemap, TREEMAP_COLORS } from './treemap/model';
	import TreemapPlot from './treemap/plot.svelte';
	import TreemapTooltip from './treemap/tooltip.svelte';

	const defaultFormat = (value: number) =>
		value.toLocaleString('en-US', { maximumFractionDigits: 2 });

	let {
		data,
		label: customLabel,
		formatValue,
		colors = TREEMAP_COLORS,
		textColor = '#ffffff',
		activeId: activeIdProp = $bindable(),
		defaultActiveId = null,
		onActiveChange,
		labels,
		class: className,
		children
	}: TreemapProps = $props();

	const t = useMessages('treemap', treemapMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();
	const labelText = $derived(customLabel ?? t('label'));

	const model = $derived(buildTreemap(data, colors, textColor));
	let size = $state({ width: 1000, height: 625 });
	const tiles = $derived(layoutTreemap(model.nodes, size.width, size.height));
	const cursor = useRowCursor(() => tiles, () => '');

	function handleActiveChange(id: string | null) {
		if (activeIdProp !== undefined) activeIdProp = id;
		onActiveChange?.(id);
	}
	const inspection = useInspection({
		ids: () => tiles.map((tile) => tile.id),
		activeId: () => activeIdProp,
		defaultActiveId: untrack(() => defaultActiveId),
		onActiveChange: handleActiveChange
	});
	const active = $derived(tiles[inspection.activeIndex] ?? null);

	let buttons = $state(new Map<string, HTMLButtonElement>());

	function registerButton(id: string, node: HTMLButtonElement | null) {
		if (node) {
			if (buttons.get(id) !== node) buttons = new Map(buttons).set(id, node);
		} else if (buttons.has(id)) {
			const next = new Map(buttons);
			next.delete(id);
			buttons = next;
		}
	}

	const ctx: TreemapContextValue = {
		get nodes() {
			return model.nodes;
		},
		get items() {
			return model.items;
		},
		get tiles() {
			return tiles;
		},
		get size() {
			return size;
		},
		setSize: (next) => (size = next),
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
		tooltipId: inspection.tooltipId,
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		}
	};
	setContext(TREEMAP_KEY, ctx);
</script>

<section aria-label={labelText} data-slot="treemap" class={cn('min-w-0 w-full space-y-4', className)}>
	{#if children}
		{@render children()}
	{:else}
		<TreemapPlot />
		<TreemapTooltip />
		<TreemapLegend />
	{/if}
	<div class="sr-only">
		<table>
			<caption>{t('tableCaption', { label: labelText })}</caption>
			<thead>
				<tr>
					<th scope="col">{t('item')}</th>
					<th scope="col">{t('value')}</th>
					<th scope="col">{t('share')}</th>
					<th scope="col">{t('details')}</th>
				</tr>
			</thead>
			<tbody>
				{#each model.items as item (item.id)}
					<tr>
						<th scope="row">{item.path.join(' / ')}</th>
						<td>{formatValue ? formatValue(item.value) : defaultFormat(item.value)}</td>
						<td>{(item.share * 100).toFixed(1)}%</td>
						<td>{item.description ?? ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
