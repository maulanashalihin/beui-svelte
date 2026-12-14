<script lang="ts">
	import { getContext } from 'svelte';
	import { TOOLTIP_KEY, type TooltipState } from '../motion/tooltip/tooltip-state.svelte';

	let { el }: { el: HTMLElement | SVGElement | null } = $props();

	const ctx = getContext<TooltipState>(TOOLTIP_KEY);
	if (!ctx) throw new Error('TooltipAnchor must be used inside <Tooltip>');

	$effect(() => {
		ctx.triggerEl = el;
		return () => {
			if (ctx.triggerEl === el) ctx.triggerEl = null;
		};
	});
</script>
