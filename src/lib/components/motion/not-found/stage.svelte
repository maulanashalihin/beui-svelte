<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface NotFoundStageProps {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { class: className, children }: NotFoundStageProps = $props();
</script>

<!-- Centers a variant and gives it a consistent minimum stage height. -->
<div
	class={cn(
		'flex min-h-[420px] w-full flex-col items-center justify-center gap-8 px-4 text-center',
		className
	)}
>
	{@render children?.()}
</div>
