<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export { volumeProfileMessages, type VolumeProfileMessages } from './volume-profile/messages';
	export type { VolumeProfileBin, VolumeProfileRow } from './volume-profile/model';

	export interface VolumeProfileProps {
		/** Already-aggregated executed volume. Sorted by price; unequal bins and gaps are supported. */
		data: readonly import('./volume-profile/model').VolumeProfileBin[];
		/** Chart name, used in its accessible labels. Default: "Volume profile" */
		label?: string;
		/** Volume unit shown after amounts. Default: "units" */
		unit?: string;
		/** Formats prices in the plot, tooltip and summary. Defaults to up to 2 decimals. */
		formatPrice?: (price: number) => string;
		/** Formats volume amounts in the tooltip and summary. Defaults to up to 2 decimals. */
		formatVolume?: (volume: number) => string;
		/** Target fraction, default 0.7. Whole bins may cover less; the POC is always included.
		 * Set false to hide the value area. Equal-volume POCs favor the lower price. */
		valueArea?: number | false;
		/** Bar color for regular price levels. Default: "#0285f7" */
		color?: string;
		/** Color for the point of control bar and its marker. Default: "#f59e0b" */
		pocColor?: string;
		/** Id of the inspected bin, or null for none, for controlled use (`bind:activeId`). */
		activeId?: string | null;
		/** Id of the bin inspected at first when uncontrolled. Default: null */
		defaultActiveId?: string | null;
		/** Called with the bin id when inspection moves, or null when it clears. */
		onActiveChange?: (id: string | null) => void;
		/** Override any built-in string. */
		labels?: Partial<import('./volume-profile/messages').VolumeProfileMessages>;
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
	import {
		VOLUME_PROFILE_KEY,
		type VolumeProfileContextValue,
		type VolumeProfileRowData
	} from './volume-profile/context.svelte';
	import { volumeProfileMessages } from './volume-profile/messages';
	import { buildVolumeProfile } from './volume-profile/model';
	import VolumeProfilePlot from './volume-profile/plot.svelte';
	import VolumeProfileSummary from './volume-profile/summary.svelte';
	import VolumeProfileTooltip from './volume-profile/tooltip.svelte';

	const formatNumber = (value: number) =>
		value.toLocaleString('en-US', { maximumFractionDigits: 2 });

	let {
		data,
		label: labelProp,
		unit: unitProp,
		formatPrice,
		formatVolume,
		valueArea = 0.7,
		color = '#0285f7',
		pocColor = '#f59e0b',
		activeId: activeIdProp = $bindable(),
		defaultActiveId = null,
		onActiveChange,
		labels,
		class: className,
		children
	}: VolumeProfileProps = $props();

	const t = useMessages('volumeProfile', volumeProfileMessages, () => labels);
	const reduceHook = useReducedMotion();
	const hoverHook = useHoverCapable();
	const labelText = $derived(labelProp ?? t('label'));
	const unitText = $derived(unitProp ?? t('unit'));

	const model = $derived(buildVolumeProfile(data, valueArea));

	function handleActiveChange(id: string | null) {
		if (activeIdProp !== undefined) activeIdProp = id;
		onActiveChange?.(id);
	}
	const inspection = useInspection({
		ids: () => model.rows.map((row) => row.id),
		activeId: () => activeIdProp,
		defaultActiveId: untrack(() => defaultActiveId),
		onActiveChange: handleActiveChange
	});
	const activeIndex = $derived(inspection.activeIndex);
	const active = $derived(model.rows[activeIndex] ?? null);

	function setActive(id: string | null) {
		inspection.setActive(id);
	}
	function setActiveIndexIndex(next: number) {
		const row = model.rows[next];
		if (row) inspection.setActive(row.id);
	}

	const fmtPrice = (v: number) => (formatPrice ? formatPrice(v) : formatNumber(v));
	const fmtVolume = (v: number) => (formatVolume ? formatVolume(v) : formatNumber(v));

	function describe(row: VolumeProfileRowData) {
		return [
			t('range', { low: fmtPrice(row.priceLow), high: fmtPrice(row.priceHigh) }),
			t('amount', { volume: fmtVolume(row.volume), unit: unitText }),
			t('shareOfTotal', { share: `${(row.share * 100).toFixed(1)}%` }),
			row.isPoc ? t('poc') : row.inValueArea ? t('inside') : null
		]
			.filter(Boolean)
			.join('. ');
	}

	const ctx: VolumeProfileContextValue = {
		get rows() {
			return model.rows;
		},
		get poc() {
			return model.poc;
		},
		get valueArea() {
			return model.valueArea;
		},
		get totalVolume() {
			return model.totalVolume;
		},
		get maxVolume() {
			return model.maxVolume;
		},
		get priceLow() {
			return model.priceLow;
		},
		get priceHigh() {
			return model.priceHigh;
		},
		get label() {
			return labelText;
		},
		get unit() {
			return unitText;
		},
		t,
		formatPrice: (v) => fmtPrice(v),
		formatVolume: (v) => fmtVolume(v),
		get color() {
			return color;
		},
		get pocColor() {
			return pocColor;
		},
		describe,
		get active() {
			return active;
		},
		get activeIndex() {
			return activeIndex;
		},
		setActive,
		setActiveIndex: setActiveIndexIndex,
		get plotEl() {
			return inspection.plotEl;
		},
		set plotEl(el) {
			inspection.setPlotEl(el);
		},
		tooltipId: inspection.tooltipId,
		get tooltipOpen() {
			return inspection.open;
		},
		setTooltipOpen: (open) => inspection.setOpen(open),
		get reduce() {
			return reduceHook.current;
		},
		get canHover() {
			return hoverHook.current;
		}
	};
	setContext(VOLUME_PROFILE_KEY, ctx);
</script>

<section aria-label={labelText} data-slot="volume-profile" class={cn('min-w-0 w-full space-y-5', className)}>
	{#if children}
		{@render children()}
	{:else}
		<VolumeProfilePlot />
		<VolumeProfileTooltip />
		<VolumeProfileSummary />
	{/if}
	<div class="sr-only">
		<table>
			<caption>{t('caption', { label: labelText })}</caption>
			<thead>
				<tr>
					<th scope="col">{t('priceRange')}</th>
					<th scope="col">{t('volume', { unit: unitText })}</th>
					<th scope="col">{t('share')}</th>
					<th scope="col">{t('level')}</th>
				</tr>
			</thead>
			<tbody>
				{#each model.rows as row (row.id)}
					<tr>
						<th scope="row">
							{t('range', { low: fmtPrice(row.priceLow), high: fmtPrice(row.priceHigh) })}
						</th>
						<td>{fmtVolume(row.volume)}</td>
						<td>{(row.share * 100).toFixed(1)}%</td>
						<td>
							{row.isPoc
								? t('poc')
								: row.inValueArea
									? t('inside')
									: model.valueArea
										? t('outside')
										: '–'}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
