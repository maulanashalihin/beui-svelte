<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ComboboxGroupProps {
		children?: Snippet;
		/** Classes merged onto the group element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { cn } from '../../../utils';
	import { COMBOBOX_GROUP_KEY, useComboboxContext } from './context.svelte';

	let { children, class: className }: ComboboxGroupProps = $props();

	const ctx = useComboboxContext('ComboboxGroup');
	const groupId = untrack(() => `beui-combobox-group-${Math.random().toString(36).slice(2, 10)}`);
	setContext(COMBOBOX_GROUP_KEY, groupId);
</script>

<fieldset
	hidden={!ctx.hasVisibleItems(groupId)}
	class={cn('m-0 min-w-0 border-0 p-0 py-0.5', className)}
>
	{@render children?.()}
</fieldset>
