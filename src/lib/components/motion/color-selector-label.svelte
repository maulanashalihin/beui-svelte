<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ColorSelectorLabelProps
		extends Omit<HTMLAttributes<HTMLLegendElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: ColorSelectorLabelProps = $props();
</script>

<legend
	{...rest}
	class={cn('mb-3 p-0 text-sm font-medium text-muted-foreground', className)}
>
	{@render children?.()}
</legend>
