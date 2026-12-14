<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ResourceMenuActionProps {
		/** Icon shown before the label. */
		icon: Snippet;
		/** Called when the action is picked. */
		onSelect: () => void;
		children?: Snippet;
	}
</script>

<script lang="ts">
	let { icon, onSelect, children }: ResourceMenuActionProps = $props();
</script>

<!-- The same row shape as every library menu: rounded-lg inside the
     panel's p-2 (16 − 8), and a foreground tint for hover and focus. -->
<button
	type="button"
	onclick={onSelect}
	class="flex h-8 w-full items-center gap-2 rounded-lg px-3 text-left text-xs text-foreground outline-none transition-colors hover:bg-foreground/[0.07] focus-visible:bg-foreground/[0.07] focus-visible:ring-2 focus-visible:ring-ring"
>
	{@render icon()}
	<span class="min-w-0 truncate">{@render children?.()}</span>
</button>
