<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface DropdownMenuTriggerProps extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Use the rendered child element as the trigger instead of rendering a
		 * button. Listeners and aria wiring land on that element (found inside a
		 * box-less wrapper; React clones the child directly).
		 */
		asChild?: boolean;
		/** Stops clicks and arrow keys from opening the menu. Default: false */
		disabled?: boolean;
		/** Classes merged onto the rendered button (or the child, with `asChild`). */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { getRoot } from './dropdown-menu/context.svelte';

	let {
		asChild = false,
		disabled = false,
		class: className,
		children,
		...rest
	}: DropdownMenuTriggerProps = $props();

	const root = getRoot('DropdownMenuTrigger');

	let wrapEl = $state<HTMLElement | null>(null);
	let buttonEl = $state<HTMLButtonElement | null>(null);

	// Listeners go on the element itself when mounted, so a consumer's own
	// handlers (registered by the template first) run before ours and can
	// `preventDefault` to keep the menu closed.
	$effect(() => {
		const anchor = (asChild
			? ((wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl)
			: buttonEl) as HTMLElement | null;
		root.triggerEl = anchor;
		if (!anchor) return;

		const onClick = (event: MouseEvent) => {
			if (event.defaultPrevented || disabled) return;
			// `detail` is 0 for a click the keyboard synthesized from Enter or Space:
			// that opener wants the first row and no animation, a pointer wants no
			// row picked yet and the menu to grow out of the trigger.
			const keyboard = event.detail === 0;
			root.setOpen(!root.open, keyboard ? 'first' : 'panel', keyboard);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || disabled) return;
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault();
				root.setOpen(true, event.key === 'ArrowDown' ? 'first' : 'last', true);
			}
		};

		anchor.addEventListener('click', onClick);
		anchor.addEventListener('keydown', onKeyDown);
		return () => {
			if (root.triggerEl === anchor) root.triggerEl = null;
			anchor.removeEventListener('click', onClick);
			anchor.removeEventListener('keydown', onKeyDown);
		};
	});

	// Aria wiring lands on the consumer's own element with `asChild` (React
	// clones it onto the child).
	$effect(() => {
		if (!asChild) return;
		const anchor = (wrapEl?.querySelector(':scope > *') as HTMLElement | null) ?? wrapEl;
		if (!anchor) return;
		const previous = {
			id: anchor.getAttribute('id'),
			haspopup: anchor.getAttribute('aria-haspopup'),
			expand: anchor.getAttribute('aria-expanded'),
			controls: anchor.getAttribute('aria-controls'),
			state: anchor.getAttribute('data-state')
		};
		if (!anchor.id) anchor.id = root.triggerId;
		anchor.setAttribute('aria-haspopup', 'menu');
		anchor.setAttribute('aria-expanded', root.open ? 'true' : 'false');
		if (root.open) anchor.setAttribute('aria-controls', root.menuId);
		else anchor.removeAttribute('aria-controls');
		anchor.setAttribute('data-state', root.open ? 'open' : 'closed');
		const applied: string[] = [];
		for (const token of (className ?? '').split(/\s+/).filter(Boolean)) {
			if (!anchor.classList.contains(token)) applied.push(token);
			anchor.classList.add(token);
		}
		return () => {
			for (const token of applied) anchor.classList.remove(token);
			for (const [name, value] of [
				['id', previous.id],
				['aria-haspopup', previous.haspopup],
				['aria-expanded', previous.expand],
				['aria-controls', previous.controls],
				['data-state', previous.state]
			] as const) {
				if (value === null) anchor.removeAttribute(name);
				else anchor.setAttribute(name, value);
			}
		};
	});
</script>

{#if asChild}
	<span bind:this={wrapEl} class="contents">
		{@render children?.()}
	</span>
{:else}
	<button
		bind:this={buttonEl}
		type="button"
		id={root.triggerId}
		aria-haspopup="menu"
		aria-expanded={root.open}
		aria-controls={root.open ? root.menuId : undefined}
		data-state={root.open ? 'open' : 'closed'}
		{disabled}
		{...rest}
		class={cn(className)}
	>
		{@render children?.()}
	</button>
{/if}
