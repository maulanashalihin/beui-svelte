<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface SortableListGroupProps extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		/** Classes merged onto the list element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useSortableListContext } from './context.svelte';

	let {
		class: className,
		'aria-label': ariaLabel,
		children,
		...rest
	}: SortableListGroupProps = $props();

	const ctx = useSortableListContext('SortableListGroup');
</script>

<!-- The ordered rows; keep headers and footer controls outside this group. -->
<ul {...rest} aria-label={ariaLabel ?? ctx.label} class={cn('space-y-2', className)}>
	{@render children?.()}
</ul>
