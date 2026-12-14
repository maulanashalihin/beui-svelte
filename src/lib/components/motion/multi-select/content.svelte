<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ListboxPanelPlacement } from '../combobox/listbox-panel.svelte';

	export interface MultiSelectContentProps extends ListboxPanelPlacement {
		children?: Snippet;
	}
</script>

<script lang="ts">
	import ListboxPanel from '../combobox/listbox-panel.svelte';
	import { useMultiSelectContext } from './context.svelte';

	let {
		children,
		side = 'bottom',
		align = 'start',
		sideOffset = 6,
		avoidCollisions = true,
		class: className
	}: MultiSelectContentProps = $props();

	const ctx = useMultiSelectContext('MultiSelectContent');

	function registerContent(el: HTMLElement | null) {
		ctx.contentEl = el;
	}
</script>

<ListboxPanel
	name="multi-select"
	open={ctx.open}
	reduce={ctx.reduce}
	triggerEl={ctx.triggerEl}
	{side}
	{align}
	{sideOffset}
	{avoidCollisions}
	class={className}
	onRegisterContent={registerContent}
>
	{@render children?.()}
</ListboxPanel>
