<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AlertContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: AlertContentProps = $props();
</script>

<div
	data-slot="alert-content"
	class={cn('min-w-0 flex-1 space-y-1', className)}
	{...rest}
>
	{@render children?.()}
</div>
