<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CardActionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: CardActionProps = $props();
</script>

<!-- Sits beside the title and description inside CardHeader. Flex, not block:
	an inline-flex control would otherwise sit on a text baseline that moves
	when its mark appears. -->
<div
	data-slot="card-action"
	class={cn(
		'col-start-2 row-span-2 row-start-1 flex items-center self-start justify-self-end',
		className
	)}
	{...rest}
>
	{@render children?.()}
</div>
