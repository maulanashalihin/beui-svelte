<script lang="ts" module>
	export interface OrderBookBalanceProps {
		/** Classes merged onto the balance block. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PANEL } from '../../../ease';
	import { cn } from '../../../utils';
	import { getOrderBook } from './context.svelte';

	let { class: className }: OrderBookBalanceProps = $props();

	const ctx = getOrderBook('OrderBookBalance');
	const total = $derived(ctx.bidTotal + ctx.askTotal);
	const ratio = $derived(total ? ctx.bidTotal / total : 0.5);

	const bar = new Spring(untrack(() => ratio), {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});

	$effect(() => {
		const r = ratio;
		if (ctx.reduce) void bar.set(r, { instant: true });
		else void bar.set(r, { instant: true });
	});
</script>

<div class={cn('space-y-2 border-t border-border px-4 pb-3 pt-3', className)}>
	<div class="flex justify-between text-[11px]">
		<span class="text-emerald-700 dark:text-emerald-400">
			{ctx.t('bids')} {total ? `${(ratio * 100).toFixed(1)}%` : '–'}
		</span>
		<span class="text-muted-foreground">{ctx.t('visibleDepth')}</span>
		<span class="text-rose-600 dark:text-rose-400">
			{ctx.t('asks')} {total ? `${((1 - ratio) * 100).toFixed(1)}%` : '–'}
		</span>
	</div>
	<div aria-hidden="true" class="relative h-1 overflow-hidden rounded-full bg-rose-500/25">
		<div
			class="absolute inset-0 origin-left bg-emerald-500/60"
			style="transform: scaleX({bar.current});"
		></div>
	</div>
</div>
