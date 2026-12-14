<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ListboxPanelPlacement } from './listbox-panel.svelte';

	export interface ComboboxContentProps extends ListboxPanelPlacement {
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { useComboboxContext } from './context.svelte';
	import ListboxPanel from './listbox-panel.svelte';

	let {
		children,
		side = 'bottom',
		align = 'start',
		sideOffset = 6,
		avoidCollisions = true,
		class: className
	}: ComboboxContentProps = $props();

	const ctx = useComboboxContext('ComboboxContent');

	function registerContent(el: HTMLElement | null) {
		ctx.contentEl = el;
	}
</script>

<ListboxPanel
	name="combobox"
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
