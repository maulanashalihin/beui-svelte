/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
export const sortableListMessages = {
	label: 'Sortable items',
	instructions:
		'Drag a handle to reorder. With a handle focused, use Up and Down to move, Home and End to move to the edges.',
	moved: '{item} moved to position {position} of {total}.',
	restored: 'Previous order restored.',
	reorder: 'Reorder {item}',
	undo: 'Undo reorder'
};

export type SortableListMessages = typeof sortableListMessages;

/** The resolved translator the root hands to its parts. */
export type SortableListTranslate = (
	key: keyof SortableListMessages & string,
	values?: Record<string, string | number>
) => string;
