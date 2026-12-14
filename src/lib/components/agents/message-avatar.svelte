<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface MessageAvatarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'placeholder'> {
		/** Keep an empty avatar slot so grouped messages remain aligned. Default: false */
		placeholder?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let {
		placeholder = false,
		class: className,
		children,
		...rest
	}: MessageAvatarProps = $props();
</script>

<div
	data-slot="message-avatar"
	aria-hidden={placeholder || undefined}
	{...rest}
	class={cn(
		'grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-medium text-muted-foreground [&_img]:size-full [&_img]:object-cover [&_svg]:size-3.5',
		placeholder && 'invisible',
		className
	)}
>
	{@render children?.()}
</div>
