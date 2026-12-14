<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CenterMorphModalTriggerProps
		extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Use the rendered child element as the trigger instead of rendering a
		 * button. The toggle wiring is attached to that element directly
		 * (React clones the child; Svelte cannot clone snippets, so the
		 * element is found inside a box-less wrapper).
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
	}: CenterMorphModalTriggerProps = $props();

	const ctx = getContext<CenterMorphModalContextValue>(CENTER_MORPH_MODAL_KEY);
	if (!ctx) throw new Error('CenterMorphModalTrigger must be used within <CenterMorphModal>');

	let el = $state<HTMLElement | null>(null);

	// Attach to the consumer's element itself: its own handlers (registered by
	// the template first) run before ours and can `preventDefault` the toggle.
	$effect(() => {
		if (!asChild) return;
		const anchor = (el?.querySelector(':scope > *') as HTMLElement | null) ?? el;
		if (!anchor) return;
		const previous = {
			id: anchor.getAttribute('id'),
			haspopup: anchor.getAttribute('aria-haspopup'),
			expanded: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls')
		};
		const onClick = (event: MouseEvent) => {
			if (!event.defaultPrevented) ctx.setOpen(!ctx.open);
		};
		anchor.addEventListener('click', onClick);
		anchor.id = ctx.triggerId;
		anchor.setAttribute('aria-haspopup', 'dialog');
		anchor.setAttribute('aria-expanded', ctx.open ? 'true' : 'false');
		if (ctx.open) anchor.setAttribute('aria-controls', ctx.contentId);
		else anchor.removeAttribute('aria-controls');
		return () => {
			anchor.removeEventListener('click', onClick);
			for (const [name, value] of [
				['id', previous.id],
				['aria-haspopup', previous.haspopup],
				['aria-expanded', previous.expanded],
				['aria-controls', previous.controls]
			] as const) {
				if (value === null) anchor.removeAttribute(name);
				else anchor.setAttribute(name, value);
			}
		};
	});
</script>

{#if asChild}
	<span bind:this={el} class="contents">
		{@render children?.()}
	</span>
{:else}
	<button
		type="button"
		id={ctx.triggerId}
		aria-haspopup="dialog"
		aria-expanded={ctx.open}
		aria-controls={ctx.open ? ctx.contentId : undefined}
		{...rest}
		onclick={(event) => {
			onclickProp?.(event);
			if (!event.defaultPrevented) ctx.setOpen(!ctx.open);
		}}
		class={className}
	>
		{@render children?.()}
	</button>
{/if}
