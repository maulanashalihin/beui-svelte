<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface SharedLayoutBgItemProps
		extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Stable id this item's pill is keyed by. */
		id: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { cn } from '../../utils';
	import {
		SHARED_LAYOUT_BG_KEY,
		type SharedLayoutBgContextValue
	} from './shared-layout-bg.svelte';

	let {
		id,
		class: className,
		children,
		onpointerenter,
		onfocusin,
		...rest
	}: SharedLayoutBgItemProps = $props();

	const ctx = getContext<SharedLayoutBgContextValue>(SHARED_LAYOUT_BG_KEY);
	if (!ctx) throw new Error('SharedLayoutBgItem must be used within <SharedLayoutBg>');

	let el = $state<HTMLElement | null>(null);
	$effect(() => {
		const node = el;
		if (node) untrack(() => ctx.register(id, node));
		return () => untrack(() => ctx.unregister(id));
	});
</script>

<div
	bind:this={el}
	data-shared-bg-item={id}
	class={cn('relative', className)}
	onpointerenter={(e) => {
		onpointerenter?.(e);
		if (e.pointerType === 'mouse') ctx.setActive(id);
	}}
	onfocusin={(e) => {
		onfocusin?.(e);
		ctx.setActive(id);
	}}
	{...rest}
>
	<div class="relative z-10">
		{@render children?.()}
	</div>
</div>
