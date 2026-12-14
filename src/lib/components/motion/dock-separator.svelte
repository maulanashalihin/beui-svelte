<script lang="ts" module>
	export interface DockSeparatorProps {
		/** Classes merged onto the separator element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className }: DockSeparatorProps = $props();
</script>

<span aria-hidden="true" class={cn('mx-1 h-6 w-px shrink-0 self-center bg-border', className)}></span>
