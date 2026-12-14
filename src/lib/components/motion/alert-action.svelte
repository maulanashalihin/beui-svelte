<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AlertActionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: AlertActionProps = $props();
</script>

<!-- Compose buttons or links here; this part never creates a nested button. -->
<div
	data-slot="alert-action"
	class={cn('flex flex-wrap items-center gap-2 pt-2', className)}
	{...rest}
>
	{@render children?.()}
</div>
