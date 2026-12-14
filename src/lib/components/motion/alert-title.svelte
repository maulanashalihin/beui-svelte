<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AlertTitleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: AlertTitleProps = $props();
</script>

<div
	data-slot="alert-title"
	class={cn('leading-5 font-medium text-pretty', className)}
	{...rest}
>
	{@render children?.()}
</div>
