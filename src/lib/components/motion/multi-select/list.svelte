<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MultiSelectListProps {
		children?: Snippet;
		/** Accessible name for the listbox. Default: "Options" */
		ariaLabel?: string;
		/** Classes merged onto the scrolling list element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { cn } from '../../../utils';
	import { useMultiSelectContext } from './context.svelte';

	let { children, ariaLabel, class: className }: MultiSelectListProps = $props();

	const ctx = useMultiSelectContext('MultiSelectList');

	let listEl = $state<HTMLDivElement | null>(null);

	// Shared highlight rect, spring-glided between rows (layoutId in React):
	// the active row's measured rect, sprung after the pointer and the keys.
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, hlOpts);
	const hlY = new Spring(0, hlOpts);
	const hlW = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlVisible = $state(false);

	$effect(() => {
		const list = listEl;
		const activeValue = ctx.activeValue;
		// Re-measure after the result set changes even when the active row
		// itself did not move (a group above it may have hidden).
		void ctx.visibleCount;
		if (!list || !activeValue) {
			hlVisible = false;
			return;
		}
		const item = Array.from(list.querySelectorAll<HTMLElement>('[data-listbox-id]')).find(
			(el) => el.dataset.listboxId === activeValue
		);
		if (!item) {
			hlVisible = false;
			return;
		}
		const lr = list.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const tx = ir.left - lr.left + list.scrollLeft;
		const ty = ir.top - lr.top + list.scrollTop;
		if (ctx.reduce || !hlVisible) {
			void hlX.set(tx, { instant: true });
			void hlY.set(ty, { instant: true });
			void hlW.set(ir.width, { instant: true });
			void hlH.set(ir.height, { instant: true });
		} else {
			hlX.target = tx;
			hlY.target = ty;
			hlW.target = ir.width;
			hlH.target = ir.height;
		}
		hlVisible = true;
	});
</script>

<div
	bind:this={listEl}
	id={ctx.listId}
	role="listbox"
	aria-label={ariaLabel ?? ctx.t('listLabel')}
	aria-multiselectable="true"
	class={cn(
		'relative isolate max-h-64 overflow-y-auto overscroll-contain p-2 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden',
		className
	)}
>
	{#if hlVisible}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-foreground/[0.07]"
			style="width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
		></span>
	{/if}
	<div class="relative z-10">
		{@render children?.()}
	</div>
</div>
