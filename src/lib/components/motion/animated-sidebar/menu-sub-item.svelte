<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuSubItemProps
		extends Omit<HTMLAttributes<HTMLLIElement>, 'class'> {
		/** Classes merged onto the item element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import {
		ANIMATED_SIDEBAR_SUB_KEY,
		type AnimatedSidebarSubContextValue
	} from './menu-sub.svelte';
	import { SUBMENU_CLOSE_MS, SUBMENU_ITEM_MS, SUBMENU_OPEN_DELAY_MS, SUBMENU_STAGGER_CLOSE_MS, SUBMENU_STAGGER_OPEN_MS } from './motion';

	let {
		class: className,
		children,
		...rest
	}: AnimatedSidebarMenuSubItemProps = $props();

	const subCtx = getContext<AnimatedSidebarSubContextValue>(ANIMATED_SIDEBAR_SUB_KEY);
	if (!subCtx) {
		throw new Error('AnimatedSidebarMenuSubItem must be used within <AnimatedSidebarMenuSub>.');
	}

	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	$effect(() => {
		subCtx.registerItem(uid);
		return () => subCtx.unregisterItem(uid);
	});

	const index = $derived(Math.max(0, subCtx.items.indexOf(uid)));
	const itemCount = $derived(subCtx.items.length);

	const prog = new Tween(untrack(() => (subCtx.open ? 1 : 0)), {
		duration: SUBMENU_ITEM_MS,
		easing: easeOut
	});
	$effect(() => {
		const showing = subCtx.open;
		if (subCtx.reduce) {
			void prog.set(showing ? 1 : 0, { duration: 0 });
			return;
		}
		const delay = showing
			? SUBMENU_OPEN_DELAY_MS + index * SUBMENU_STAGGER_OPEN_MS
			: Math.max(0, itemCount - 1 - index) * SUBMENU_STAGGER_CLOSE_MS;
		void prog.set(showing ? 1 : 0, {
			duration: showing ? SUBMENU_ITEM_MS : SUBMENU_CLOSE_MS,
			delay,
			easing: easeOut
		});
	});
</script>

<li
	{...rest}
	data-slot="sidebar-menu-sub-item"
	style="opacity: {prog.current}; transform: translateY({-6 *
		(1 - prog.current)}px); filter: blur({3 * (1 - prog.current)}px);"
	class={cn('relative min-w-0', className)}
>
	{@render children?.()}
</li>
