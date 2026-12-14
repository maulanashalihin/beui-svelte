<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ContextMenuShortcutProps {
		children?: Snippet;
		/** Classes merged onto the shortcut text. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { children, class: className }: ContextMenuShortcutProps = $props();
</script>

<span
	aria-hidden="true"
	class={cn(
		'ml-auto pl-4 text-[11px] font-medium tracking-wide text-muted-foreground',
		className
	)}
>
	{@render children?.()}
</span>
