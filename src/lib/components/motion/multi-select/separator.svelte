<script lang="ts" module>
	export interface MultiSelectSeparatorProps {
		/** Classes merged onto the separator line. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { class: className }: MultiSelectSeparatorProps = $props();
</script>

<div aria-hidden="true" class={cn('-mx-1 my-1 h-px bg-border', className)}></div>
