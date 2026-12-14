<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MultiSelectGroupProps {
		children?: Snippet;
		/** Classes merged onto the group fieldset. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { cn } from '../../../utils';
	import { MULTI_SELECT_GROUP_KEY, useMultiSelectContext } from './context.svelte';

	let { children, class: className }: MultiSelectGroupProps = $props();

	const ctx = useMultiSelectContext('MultiSelectGroup');
	const groupId = untrack(() => `beui-multi-select-group-${Math.random().toString(36).slice(2, 10)}`);
	setContext(MULTI_SELECT_GROUP_KEY, groupId);
</script>

<fieldset
	hidden={!ctx.hasVisibleItems(groupId)}
	class={cn('m-0 min-w-0 border-0 p-0 py-0.5', className)}
>
	{@render children?.()}
</fieldset>
