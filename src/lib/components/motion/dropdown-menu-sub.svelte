<script lang="ts" module>
	import { getContext } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { FocusTarget } from './dropdown-menu/context.svelte';

	export interface SubContextValue {
		id: string;
		contentId: string;
		open: boolean;
		focus: FocusTarget;
		/** The trigger row element. */
		triggerEl: HTMLElement | null;
		/** The submenu panel element. */
		panelEl: HTMLElement | null;
		setOpen: (open: boolean, focus?: FocusTarget, instant?: boolean) => void;
	}

	export const SUB_KEY = 'beui-dropdown-menu-sub';

	export function getSub(component: string): SubContextValue {
		const ctx = getContext<SubContextValue>(SUB_KEY);
		if (!ctx) throw new Error(`${component} must be used within <DropdownMenuSub>`);
		return ctx;
	}

	export interface DropdownMenuSubProps {
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { getLevel, type FocusTarget as FocusTargetType } from './dropdown-menu/context.svelte';

	let { children }: DropdownMenuSubProps = $props();

	const level = getLevel('DropdownMenuSub');
	const id = untrack(() => `beui-dropdown-menu-sub-${Math.random().toString(36).slice(2, 10)}`);
	const contentId = `${id}-content`;

	// Closes with its parent: an exiting menu takes its submenu out with it.
	const open = $derived(level.openSub === id && level.present);

	function setOpen(next: boolean, focus: FocusTargetType = 'none', instant?: boolean) {
		level.setOpenSub(next ? id : null, focus, instant);
	}

	const ctx = $state<SubContextValue>(
		untrack(() => ({
			id,
			contentId,
			open: false,
			focus: 'none',
			triggerEl: null,
			panelEl: null,
			setOpen
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.focus = level.subFocus;
	});

	setContext(SUB_KEY, ctx);
</script>

{@render children?.()}
