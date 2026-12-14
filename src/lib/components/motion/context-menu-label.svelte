<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ContextMenuLabelProps {
		children?: Snippet;
		/** Adds left padding to line up with inset items. Default: false */
		inset?: boolean;
		/** Classes merged onto the label element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { children, inset = false, class: className }: ContextMenuLabelProps = $props();
</script>

<div
	class={cn(
		'px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase',
		inset && 'pl-9',
		className
	)}
>
	{@render children?.()}
</div>
