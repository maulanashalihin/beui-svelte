<script lang="ts" module>
	import type { TableColumn } from './types.svelte';

	export interface SkeletonRowsProps<T> {
		/** How many placeholder rows to render. */
		count: number;
		/** Columns to lay the placeholders out against. */
		columns: TableColumn<T>[];
		/** Whether a leading checkbox cell is present. */
		selectable: boolean;
		/** Fixed row height in px. */
		rowHeight: number;
	}
</script>

<script lang="ts" generics="T">
	import { cn } from '../../../utils';
	import { alignText } from './utils.svelte';

	let { count, columns, selectable, rowHeight }: SkeletonRowsProps<T> = $props();

	const rows = $derived(Array.from({ length: Math.max(count, 0) }, (_, r) => r));
</script>

{#each rows as r (r)}
	<tr style="height: {rowHeight}px" class="border-b border-border/60">
		{#if selectable}<td></td>{/if}
		{#each columns as column (column.key)}
			<td class={cn('px-4', alignText(column.align))}>
				<div
					class={cn(
						'h-3 animate-pulse rounded-full bg-muted',
						column.align === 'right' ? 'ml-auto w-10' : 'w-2/3'
					)}
				></div>
			</td>
		{/each}
		<td aria-hidden="true"></td>
	</tr>
{/each}
