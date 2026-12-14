<script lang="ts" module>
	export interface PriceTargetFanHistoryProps {
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';

	let { class: className }: PriceTargetFanHistoryProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanHistory');
	const draw = new Tween(untrack(() => (ctx.reduce ? 1 : 0)), { easing: easeOut });

	$effect(() => {
		if (!ctx.reduce) void draw.set(1, { duration: 900, easing: easeOut });
	});

	const scrub = $derived(ctx.scrub);
	const idx = $derived(scrub ?? ctx.hist.length - 1);
</script>

<g class={cn(className)}>
	{#if ctx.hist.length}
		<g
			role="slider"
			tabindex={0}
			aria-label={ctx.t('history')}
			aria-valuemin={0}
			aria-valuemax={ctx.hist.length - 1}
			aria-valuenow={idx}
			aria-valuetext={`${ctx.history[idx].date}: ${ctx.fmt(ctx.hist[idx])}`}
			aria-describedby={scrub !== null ? ctx.tooltipId : undefined}
			onfocus={() => ctx.setScrub(ctx.hist.length - 1)}
			onblur={() => ctx.setActive(null)}
			onkeydown={(event) => {
				const index = idx;
				if (event.key === 'Escape') {
					event.preventDefault();
					ctx.setActive(null);
				} else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
					event.preventDefault();
					ctx.setScrub(
						event.key === 'Home'
							? 0
							: event.key === 'End'
								? ctx.hist.length - 1
								: Math.max(
										0,
										Math.min(
											ctx.hist.length - 1,
											index + (event.key === 'ArrowRight' ? 1 : -1)
										)
									)
					);
				}
			}}
		>
			<path
				data-price-history=""
				d={ctx.geo.line}
				fill="none"
				stroke="var(--foreground)"
				stroke-width={1.5}
				stroke-linecap="round"
				pathLength={100}
				stroke-dasharray="{Math.max(0, draw.current * 100)} {100 - Math.max(0, draw.current * 100)}"
			/>
		</g>
	{/if}
</g>
