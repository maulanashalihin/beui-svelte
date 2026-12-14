<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type CardDescriptionProps = Omit<HTMLAttributes<HTMLParagraphElement>, 'class'> & {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	};
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: CardDescriptionProps = $props();
</script>

<p
	data-slot="card-description"
	class={cn('text-sm leading-relaxed text-muted-foreground', className)}
	{...rest}
>
	{@render children?.()}
</p>
