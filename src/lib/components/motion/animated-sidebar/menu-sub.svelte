<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuSubProps
		extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		/** Shows the submenu. It stays hidden while the sidebar is collapsed. */
		open: boolean;
		/** Classes merged onto the submenu list element. */
		class?: string;
		children?: Snippet;
	}

	export interface AnimatedSidebarSubContextValue {
		/** Whether the submenu is showing. */
		open: boolean;
		/** Whether the user asked the OS to reduce motion. */
		reduce: boolean;
		/** Registered item ids, in mount order. */
		items: string[];
		/** Registers a submenu item for stagger ordering. */
		registerItem: (id: string) => void;
		/** Removes a submenu item. */
		unregisterItem: (id: string) => void;
	}

	export const ANIMATED_SIDEBAR_SUB_KEY = 'beui-animated-sidebar-sub';
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { cn } from '../../../utils';
	import { useAnimatedSidebar, useAnimatedSidebarPanel } from './context.svelte';
	import { SUBMENU_CLOSE_MS, SUBMENU_OPEN_MS } from './motion';

	let {
		open,
		class: className,
		children,
		style,
		...rest
	}: AnimatedSidebarMenuSubProps = $props();

	const ctx = useAnimatedSidebar();
	const panel = useAnimatedSidebarPanel();
	const visible = $derived(open && !panel.collapsed);

	let itemIds = $state<string[]>([]);
	function registerItem(id: string) {
		if (!itemIds.includes(id)) itemIds = [...itemIds, id];
	}
	function unregisterItem(id: string) {
		if (itemIds.includes(id)) itemIds = itemIds.filter((item) => item !== id);
	}

	const subCtx = $state<AnimatedSidebarSubContextValue>(
		untrack(() => ({
			open: visible,
			reduce: ctx.reduce,
			items: itemIds,
			registerItem,
			unregisterItem
		}))
	);
	$effect(() => {
		subCtx.open = visible;
		subCtx.reduce = ctx.reduce;
		subCtx.items = itemIds;
	});
	setContext(ANIMATED_SIDEBAR_SUB_KEY, subCtx);

	const presence = usePresence(
		() => visible,
		() => {
			if (ctx.reduce) return 140;
			const stagger = Math.max(0, itemIds.length - 1) * 25;
			return SUBMENU_CLOSE_MS + stagger + 60;
		}
	);

	// Open on mount rests open; AnimatePresence `initial={false}` parity.
	const prog = new Tween(untrack(() => (visible ? 1 : 0)), {
		duration: SUBMENU_OPEN_MS,
		easing: easeOut
	});
	$effect(() => {
		const showing = visible;
		void prog.set(showing ? 1 : 0, {
			duration: ctx.reduce ? 120 : showing ? SUBMENU_OPEN_MS : SUBMENU_CLOSE_MS,
			easing: easeOut
		});
	});
	const clip = $derived(`inset(0 0 ${(1 - prog.current) * 100}% 0 round 8px)`);
</script>

{#if presence.present}
	<ul
		{...rest}
		data-slot="sidebar-menu-sub"
		style="opacity: {prog.current}; clip-path: {clip}; {style ?? ''}"
		class={cn(
			'relative mt-1 ml-5 flex min-w-0 flex-col gap-0.5 border-l border-border pl-3',
			className
		)}
	>
		{@render children?.()}
	</ul>
{/if}
