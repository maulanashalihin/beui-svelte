<script lang="ts" module>
	import type { DropdownMenuItemProps } from './dropdown-menu/item-base.svelte';

	export type { DropdownMenuItemProps };
</script>

<script lang="ts">
	import ItemBase from './dropdown-menu/item-base.svelte';

	let { children, ...props }: DropdownMenuItemProps = $props();
</script>

<ItemBase {...props}>
	{@render children?.()}
</ItemBase>
