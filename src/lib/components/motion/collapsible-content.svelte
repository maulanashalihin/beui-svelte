<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CollapsibleContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Padding and layout classes for the measured content, inside the clipping wrapper. */
		contentClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { easeOut } from '../../easing';
	import { cn } from '../../utils';
	import { COLLAPSIBLE_KEY, type CollapsibleContextValue } from './collapsible.svelte';

	let {
		class: className,
		contentClass,
		children,
		style,
		...rest
	}: CollapsibleContentProps = $props();

	const ctx = getContext<CollapsibleContextValue>(COLLAPSIBLE_KEY);
	if (!ctx) throw new Error('CollapsibleContent must be used within <Collapsible>');

	let innerEl = $state<HTMLDivElement | null>(null);
	let contentH = $state(0);

	$effect(() => {
		const node = innerEl;
		if (!node) return;
		const measure = () => (contentH = node.offsetHeight);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	// A one-pixel closed box keeps the height continuous at zero.
	const heightTween = new Tween(1, { duration: 320, easing: easeOut });
	$effect(() => {
		const target = ctx.open ? Math.max(1, contentH) : 1;
		heightTween.set(target, {
			duration: ctx.reduce ? 0 : 330,
			easing: easeOut
		});
	});

	// Closing hides focus inside: hand it back to the trigger (React parity).
	let contentEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		if (!ctx.open && contentEl?.contains(document.activeElement)) {
			ctx.triggerEl?.focus({ preventScroll: true });
		}
	});
</script>

<div
	bind:this={contentEl}
	id={ctx.contentId}
	role="region"
	aria-labelledby={ctx.triggerId}
	aria-hidden={!ctx.open || undefined}
	inert={!ctx.open}
	data-slot="collapsible-content"
	data-state={ctx.open ? 'open' : 'closed'}
	style="transform-origin: 0 0; height: {ctx.open ? heightTween.current : heightTween.current}px; {style ?? ''}"
	class={cn('overflow-hidden', className)}
	{...rest}
>
	<div
		bind:this={innerEl}
		class={cn('flow-root', contentClass)}
		style="transform-origin: 0 0; opacity: {ctx.open ? 1 : 0}; transition: opacity {ctx.open ? 180 : 120}ms cubic-bezier(0.16, 1, 0.3, 1);"
	>
		{@render children?.()}
	</div>
</div>
