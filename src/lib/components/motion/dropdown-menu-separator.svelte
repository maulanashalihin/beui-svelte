<script lang="ts" module>
	export interface DropdownMenuSeparatorProps {
		/** Classes merged onto the separator line. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className }: DropdownMenuSeparatorProps = $props();
</script>

<hr class={cn('-mx-2 my-1 h-px border-0 bg-border', className)} />
