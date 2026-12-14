<script lang="ts" module>
	export interface FunnelChartPlotProps {
		/** Classes merged onto the plot wrapper. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import NumberTicker from '../../motion/number-ticker.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { getFunnelChart } from './context.svelte';
	import { funnelPath } from './model';

	let { class: className }: FunnelChartPlotProps = $props();

	const ctx = getFunnelChart('FunnelChartPlot');
	const reduce = useReducedMotion();

	const percentage = (value: number | null) => (value === null ? '–' : `${value.toFixed(1)}%`);
	const colors = ['#1d4ed8', '#0285f7', '#0ea5e9', '#06b6d4', '#14b8a6'];

	const rows = $derived(ctx.rows);
	const proportions = $derived(rows.map((stage) => stage.proportion));

	let fromP = $state<number[]>(untrack(() => proportions));
	let toP = $state<number[]>(untrack(() => proportions));
	const tw = new Tween(1, { easing: easeOut });

	$effect(() => {
		const next = proportions;
		const current = untrack(() => toP);
		const same =
			current.length === next.length && current.every((v, i) => v === next[i]);
		if (same) return;
		const t = untrack(() => tw.current);
		const from = untrack(() => fromP);
		const base = current.length === next.length ? from.map((v, i) => v + (current[i] - v) * t) : next;
		fromP = base;
		toP = next;
		void tw.set(0, { duration: 0 });
		void tw.set(1, { duration: reduce.current ? 0 : 280, easing: easeOut });
	});

	const displayed = $derived.by(() => {
		if (fromP.length !== toP.length) return toP;
		const t = tw.current;
		return fromP.map((v, i) => v + (toP[i] - v) * t);
	});
	const horizontal = $derived(ctx.direction === 'horizontal');
</script>

{#if !rows.length}
	<p class={cn('py-16 text-center text-sm text-muted-foreground', className)}>
		{ctx.t('empty')}
	</p>
{:else}
	<div class={cn('space-y-5', className)}>
		<div class="overflow-x-auto">
			<div
				class="relative"
				style="height: {horizontal ? 300 : Math.max(320, rows.length * 72)}px; min-width: {horizontal ? rows.length * 110 : 240}px;"
			>
				<svg aria-hidden="true" viewBox="0 0 1000 500" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
					{#each rows as stage, index (stage.id)}
						<path
							d={funnelPath(displayed, index, ctx.direction)}
							fill={stage.color ?? colors[index % colors.length]}
						/>
					{/each}
				</svg>
				<ol
					aria-label={ctx.t('stages')}
					class="absolute inset-0 grid"
					style={horizontal
						? `grid-template-columns: repeat(${rows.length}, 1fr);`
						: `grid-template-rows: repeat(${rows.length}, 1fr);`}
				>
					{#each rows as stage, index (stage.id)}
						<li class="min-h-0 min-w-0">
							{#snippet tip()}
									<span class="flex flex-col gap-1.5 text-xs">
										<span class="text-muted-foreground">{stage.label}</span>
										<NumberTicker
											value={stage.value}
											format={() => ctx.formatValue(stage.value)}
											suffix={` ${ctx.unit}`}
											duration={0.35}
											startOnView={false}
											class="font-mono"
										/>
										{#if index > 0}
											<span>
												{ctx.t('fromPrevious', { percent: percentage(stage.stepConversion) })}
											</span>
											<span class="text-muted-foreground">
												{ctx.t((stage.change ?? 0) > 0 ? 'gained' : 'dropped', {
													value: ctx.formatValue(Math.abs(stage.change ?? 0))
												})}
											</span>
										{/if}
										<span class="text-muted-foreground">
											{ctx.t('ofStart', { percent: percentage(stage.conversion) })}
										</span>
									</span>
								{/snippet}
								<Tooltip content={tip} side="top">
									<button
										type="button"
										class="flex h-full w-full items-center justify-center outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
										aria-label={ctx.t('stage', {
											stage: stage.label,
											value: ctx.formatValue(stage.value),
											unit: ctx.unit,
											percent: percentage(stage.conversion)
										})}
									>
										<span class="rounded-full bg-background/85 px-2 py-1 font-mono text-xs font-medium tabular-nums">
											{ctx.formatValue(stage.value)}
										</span>
									</button>
								</Tooltip>
						</li>
					{/each}
				</ol>
			</div>
		</div>
		<div class="flex flex-wrap justify-center gap-x-6 gap-y-3">
			{#each rows as stage, index (stage.id)}
				<span class="inline-flex items-center gap-2 text-xs">
					<span
						aria-hidden="true"
						class="size-2 shrink-0 rounded-full"
						style="background-color: {stage.color ?? colors[index % colors.length]}"
					></span>
					<span>{stage.label}</span>
					<span class="font-mono text-[11px] text-muted-foreground">
						{percentage(stage.conversion)}
					</span>
				</span>
			{/each}
		</div>
	</div>
{/if}
