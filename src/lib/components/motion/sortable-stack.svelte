<script lang="ts" module>
	export type { SortableListProps as SortableStackProps } from './sortable-list.svelte';
	export { sortableListMessages } from './sortable-list/messages';
	export type { SortableListMessages } from './sortable-list/messages';
</script>

<script lang="ts" generics="T extends { id: string }">
	import type { SortableListProps } from './sortable-list.svelte';
	import SortableList from './sortable-list.svelte';

	let {
		items = $bindable(),
		defaultItems = [],
		onItemsChange,
		renderItem,
		getItemLabel,
		children,
		label,
		disabled = false,
		showUndo = true,
		class: className,
		itemClassName,
		labels
	}: SortableListProps<T> = $props();
</script>

<!-- Preserve imports from the original registry installation: the stack is
	the sortable list under its registry name. -->
<SortableList
	bind:items
	{defaultItems}
	{onItemsChange}
	{renderItem}
	{getItemLabel}
	{children}
	{label}
	{disabled}
	{showUndo}
	class={className}
	{itemClassName}
	{labels}
/>
