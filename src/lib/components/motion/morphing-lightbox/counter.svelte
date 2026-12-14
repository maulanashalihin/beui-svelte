<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ImageViewerCounterProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Classes merged onto the counter element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';

	let {
		class: className,
		children,
		...rest
	}: ImageViewerCounterProps = $props();

	const ctx = useViewerContext('ImageViewerCounter');
</script>

<span aria-live="polite" {...rest} class={cn('text-xs tabular-nums', className)}>
	{#if children}
		{@render children()}
	{:else}
		{ctx.t('counter', { current: ctx.index + 1, total: ctx.images.length })}
	{/if}
</span>
