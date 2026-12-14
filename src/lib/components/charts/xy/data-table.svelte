<script lang="ts" module>
	import type { XYChartT } from './messages';
	import type { XYRow } from './model';

	export interface XYDataTableProps {
		/** Accessible chart name, used in the table caption. */
		label: string;
		/** Normalized series rows. */
		rows: readonly XYRow[];
		/** Category labels in display order. */
		categories: readonly string[];
		/** Formats values for the cells. */
		formatValue: (value: number) => string;
		/** Message resolver for the shared `xyChart` strings. */
		t: XYChartT;
	}
</script>

<script lang="ts">
	let { label, rows, categories, formatValue, t }: XYDataTableProps = $props();
</script>

<!-- Every value stays readable by screen readers without a tab stop per mark. -->
<div class="sr-only">
	<table>
		<caption>{t('dataCaption', { label })}</caption>
		<thead>
			<tr>
				<th scope="col">{t('category')}</th>
				{#each rows as row (row.id)}
					<th scope="col">{row.name}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each categories as category, i (category)}
				<tr>
					<th scope="row">{category}</th>
					{#each rows as row (row.id)}
						{@const value = row.values[i]}
						<td>{value === null ? t('noData') : formatValue(value)}</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
