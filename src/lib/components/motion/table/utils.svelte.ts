import type { TableColumn } from './types.svelte';

export const CHECKBOX_PX = 48;
export const CHECKBOX_WIDTH = `${CHECKBOX_PX}px`;

/** Highlights the top edge of the active column's header cell. */
export const COLUMN_ACTIVE_SHADOW = 'inset 0 1px 0 var(--color-primary)';

export function alignFlex(align: TableColumn<unknown>['align']) {
	if (align === 'right') return 'justify-end';
	if (align === 'center') return 'justify-center';
	return 'justify-start';
}

export function alignText(align: TableColumn<unknown>['align']) {
	if (align === 'right') return 'text-right';
	if (align === 'center') return 'text-center';
	return 'text-left';
}

/** The raw cell value: `column.cell` is a snippet the caller renders, so this only reads the fallback property. */
export function readCell<T>(row: T, column: TableColumn<T>): unknown {
	return (row as Record<string, unknown>)[column.key];
}

export function readSortValue<T>(row: T, column: TableColumn<T>): string | number {
	if (column.sortValue) return column.sortValue(row);
	return (row as Record<string, string | number>)[column.key];
}

/**
 * The absolute width a column declared, in px, or null when it declared a share
 * of the remainder instead (`fr`, `%`, `auto`, `calc()`, nothing at all) - those
 * are worth whatever is left over, which is not a width this can add up.
 */
export function resolveColumnWidth(width: string | undefined, rootFontSize: number): number | null {
	if (!width) return null;
	const value = Number.parseFloat(width);
	if (!Number.isFinite(value)) return null;
	if (width.endsWith('px')) return value;
	// rem is the other absolute length the repo writes.
	if (width.endsWith('rem')) return value * rootFontSize;
	return null;
}
