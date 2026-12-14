<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type ViewerControlAction = 'close' | 'previous' | 'next';

	export interface ImageViewerControlButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Which viewer action this button performs. */
		action: ViewerControlAction;
		/** Classes merged onto the control button. */
		class?: string;
		children?: Snippet;
	}

	export const controlClass =
		'inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30';
</script>

<script lang="ts">
	import { ChevronLeft, ChevronRight, X } from 'lucide-svelte';
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';

	let {
		action,
		class: className,
		children,
		disabled,
		onclick,
		...rest
	}: ImageViewerControlButtonProps = $props();

	const ctx = useViewerContext('ImageViewer controls');

	const unavailable = $derived(
		action === 'previous'
			? ctx.index <= 0
			: action === 'next'
				? ctx.index < 0 || ctx.index >= ctx.images.length - 1
				: false
	);
	const ariaLabelText = $derived(
		action === 'close' ? ctx.t('close') : action === 'previous' ? ctx.t('previous') : ctx.t('next')
	);
</script>

<button
	type="button"
	aria-label={ariaLabelText}
	disabled={disabled || unavailable}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) {
			if (action === 'close') ctx.select(null);
			else ctx.move(action === 'previous' ? -1 : 1);
		}
	}}
	class={cn(controlClass, className)}
	{...rest}
>
	{#if children}
		{@render children()}
	{:else if action === 'close'}
		<X size={18} aria-hidden="true" />
	{:else if action === 'previous'}
		<ChevronLeft size={18} aria-hidden="true" />
	{:else}
		<ChevronRight size={18} aria-hidden="true" />
	{/if}
</button>
