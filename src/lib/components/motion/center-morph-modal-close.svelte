<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CenterMorphModalCloseProps
		extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Use the rendered child element as the close control instead of
		 * rendering a button. The close wiring is attached to that element
		 * directly (React clones the child; Svelte cannot clone snippets, so
		 * the element is found inside a box-less wrapper).
		 */
		asChild?: boolean;
		/** Classes merged onto the rendered button (ignored with `asChild`, where the child carries its own). */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { CENTER_MORPH_MODAL_KEY, type CenterMorphModalContextValue } from './center-morph-modal.svelte';

	let {
		asChild = false,
		class: className,
		children,
		onclick: onclickProp,
		...rest
	}: CenterMorphModalCloseProps = $props();

	const ctx = getContext<CenterMorphModalContextValue>(CENTER_MORPH_MODAL_KEY);
	if (!ctx) throw new Error('CenterMorphModalClose must be used within <CenterMorphModal>');

	let el = $state<HTMLElement | null>(null);

	// Attach to the consumer's element itself: its own handlers (registered by
	// the template first) run before ours and can `preventDefault` the close.
	$effect(() => {
		if (!asChild) return;
		const anchor = (el?.querySelector(':scope > *') as HTMLElement | null) ?? el;
		if (!anchor) return;
		const onClick = (event: MouseEvent) => {
			if (!event.defaultPrevented) ctx.setOpen(false);
		};
		anchor.addEventListener('click', onClick);
		return () => anchor.removeEventListener('click', onClick);
	});
</script>

{#if asChild}
	<span bind:this={el} class="contents">
		{@render children?.()}
	</span>
{:else}
	<button
		type="button"
		{...rest}
		onclick={(event) => {
			onclickProp?.(event);
			if (!event.defaultPrevented) ctx.setOpen(false);
		}}
		class={className}
	>
		{@render children?.()}
	</button>
{/if}
