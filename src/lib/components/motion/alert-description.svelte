<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AlertDescriptionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: AlertDescriptionProps = $props();
</script>

<div
	data-slot="alert-description"
	class={cn(
		'leading-relaxed text-pretty text-muted-foreground [&_a]:underline [&_a]:underline-offset-4',
		className
	)}
	{...rest}
>
	{@render children?.()}
</div>
