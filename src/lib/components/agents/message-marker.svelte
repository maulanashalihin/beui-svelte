<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageMarkerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { class: className, children, ...rest }: MessageMarkerProps = $props();
</script>

<div
	data-slot="message-marker"
	{...rest}
	class={cn(
		// 12px is half the one-line height (16px line, 8px padding): a short
		// marker reads as a pill, a wrapped one gets rounded corners.
		'mx-auto flex w-fit max-w-[88%] items-center gap-1.5 rounded-[12px] bg-muted/70 px-2.5 py-1 text-center text-xs text-muted-foreground',
		className
	)}
>
	{@render children?.()}
</div>
