<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DropdownMenuLabelProps {
		children?: Snippet;
		/** Indent to line up with rows that start with an icon. */
		inset?: boolean;
		/** Classes merged onto the label element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { children, inset = false, class: className }: DropdownMenuLabelProps = $props();
</script>

<div class={cn('px-3 py-1.5 text-xs font-medium text-muted-foreground', inset && 'pl-9', className)}>
	{@render children?.()}
</div>
