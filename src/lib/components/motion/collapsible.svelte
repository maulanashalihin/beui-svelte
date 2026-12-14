<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import { untrack } from 'svelte';

	export type CollapsibleState = {
		open: boolean;
		disabled: boolean;
		setOpen: (open: boolean) => void;
		toggle: () => void;
	};

	export interface CollapsibleContextValue extends CollapsibleState {
		reduce: boolean;
		contentId: string;
		triggerId: string;
		triggerEl: HTMLButtonElement | null;
	}

	export const COLLAPSIBLE_KEY = 'beui-collapsible';

	/** Shared state and actions for custom children inside a Collapsible root. */
	export function useCollapsible(): CollapsibleState {
		const ctx = getContext<CollapsibleContextValue>(COLLAPSIBLE_KEY);
		if (!ctx) throw new Error('useCollapsible must be used within <Collapsible>');
		return ctx;
	}

	export interface CollapsibleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Whether the content is shown (`bind:open`). */
		open?: boolean;
		/** Whether the content starts shown when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the content opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Ignore toggles so the content stays as it is. Default: false */
		disabled?: boolean;
		/** Layout classes for the inner wrapper, separate from the animated surface. */
		contentClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		disabled = false,
		class: className,
		contentClass,
		children,
		style,
		...rest
	}: CollapsibleProps = $props();

	const reduceHook = useReducedMotion();
	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));

	function setOpen(next: boolean) {
		if (disabled || next === open) return;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}
	function toggle() {
		setOpen(!open);
	}

	const ctx = $state<CollapsibleContextValue>({
		open: false,
		disabled: false,
		reduce: false,
		contentId: `${uid}-content`,
		triggerId: `${uid}-trigger`,
		triggerEl: null,
		setOpen,
		toggle
	});
	$effect(() => {
		ctx.open = open;
		ctx.disabled = disabled;
		ctx.reduce = reduceHook.current;
	});
	setContext(COLLAPSIBLE_KEY, ctx);
</script>

<div
	data-slot="collapsible"
	data-state={open ? 'open' : 'closed'}
	data-disabled={disabled || undefined}
	class={cn('relative w-full', className)}
	style="transform-origin: 0 0; {style ?? ''}"
	{...rest}
>
	<div class={cn('min-w-0', contentClass)} style="transform-origin: 0 0;">
		{@render children?.()}
	</div>
</div>
