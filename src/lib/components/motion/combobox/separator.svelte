<script lang="ts" module>
	export interface ComboboxSeparatorProps {
		/** Classes merged onto the separator line. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { class: className }: ComboboxSeparatorProps = $props();
</script>

<div aria-hidden="true" class={cn('-mx-1 my-1 h-px bg-border', className)}></div>
