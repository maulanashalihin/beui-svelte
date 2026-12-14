<script lang="ts" module>
	import type { BumpPosition } from './use-geometry.svelte';

	export interface BumpChartPointProps {
		/** Series this point belongs to. */
		seriesId: string;
		/** Period label of this point. */
		period: string;
		/** Series order, for the entrance stagger. */
		seriesIndex: number;
		/** Animated position (omit to render nothing). */
		position?: BumpPosition;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import { SPRING_PRESS } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { getBumpChart } from './context.svelte';
	import { PLOT } from './model';

	let { seriesId, period, seriesIndex, position }: BumpChartPointProps = $props();

	const ctx = getBumpChart('BumpChartPoint');
	const row = $derived(ctx.rows.find((item) => item.id === seriesId));
	const index = $derived(ctx.periods.indexOf(period));
	const rank = $derived(row?.ranks[index]);
	const previous = $derived(row ? row.ranks[index - 1] : undefined);
	const change = $derived(previous == null ? null : previous - (rank ?? 0));
	const activePt = $derived(ctx.highlighted === row?.id);
	const dimmed = $derived(ctx.highlighted !== null && !activePt);
	const changeLabel = $derived(
		change == null
			? ctx.t('noPrevious')
			: change === 0
				? ctx.t('noChange')
				: Math.abs(change) === 1
					? ctx.t(change > 0 ? 'upOne' : 'downOne')
					: ctx.t(change > 0 ? 'up' : 'down', { count: Math.abs(change) })
	);

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const scale = new Spring(untrack(() => (ctx.reduce ? 1 : 0.85)), pressOpts);
	const opacity = new Tween(untrack(() => (ctx.reduce ? 1 : 0)), { easing: easeOut });
	let hoveredPt = $state(false);

	$effect(() => {
		if (ctx.reduce) {
			void scale.set(1, { instant: true });
			void opacity.set(1, { duration: 0 });
			return;
		}
		void scale.set(hoveredPt && ctx.canHover ? 1.12 : 1, { instant: true });
	});

	let firstOpacity = true;
	$effect(() => {
		const d = dimmed;
		if (ctx.reduce) return;
		if (firstOpacity) {
			firstOpacity = false;
			const delay = Math.min(index, 8) * 25 + Math.min(seriesIndex, 4) * 15;
			void opacity.set(d ? 0.22 : 1, { duration: 180, delay, easing: easeOut });
		} else {
			void opacity.set(d ? 0.22 : 1, { duration: 180, easing: easeOut });
		}
	});

	const tx = $derived(position ? (position.x.current / PLOT.width) * 100 : 0);
	const ty = $derived(position ? (position.y.current / ctx.height) * 100 : 0);
</script>

{#if row && rank != null && position}
	<div
		class="pointer-events-none absolute inset-0"
		style="transform: translate({tx}%, {ty}%);"
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
			onpointerenter={() => {
				hoveredPt = true;
				if (ctx.canHover) ctx.setHovered(row.id);
			}}
			onpointerleave={() => {
				hoveredPt = false;
				ctx.setHovered(null);
			}}
		>
			{#snippet tip()}
					<span class="flex items-center justify-between gap-4 text-[11px] text-muted-foreground">
						<span>{row.name}</span>
						<span>{period}</span>
					</span>
					<span class="mt-2 flex items-baseline justify-between gap-4">
						<span class="font-mono text-lg font-medium" style="color: {row.color}">#{rank}</span>
						<span class="text-xs">{changeLabel}</span>
					</span>
					{#if previous != null}
						<span class="mt-1 block text-[11px] text-muted-foreground">
							{ctx.t('previously', { rank: previous, period: ctx.periods[index - 1] })}
						</span>
					{/if}
			{/snippet}
			<Tooltip delay={60} class="min-w-[156px]" content={tip}>
					<button
						type="button"
						aria-label={ctx.t('point', { name: row.name, period, rank })}
						aria-pressed={ctx.pinned === row.id}
						onfocus={() => ctx.setFocused(row.id)}
						onblur={() => ctx.setFocused(null)}
						onclick={() => ctx.select(ctx.pinned === row.id ? null : row.id)}
						onkeydown={(event) => {
							if (event.key === 'Escape') {
								ctx.select(null);
								ctx.setFocused(null);
								ctx.setHovered(null);
							}
						}}
						class="relative flex size-7 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
						style="color: {row.color}; opacity: {opacity.current}; transform: scale({scale.current});"
					>
						<span
							aria-hidden="true"
							class="absolute inset-0 rounded-full bg-current"
							style="opacity: {activePt ? 0.12 : 0}; transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);"
						></span>
						<span
							class="relative flex size-5 items-center justify-center rounded-full border-[1.5px] border-current bg-background font-mono text-[11px] font-medium"
						>
							{rank}
						</span>
					</button>
			</Tooltip>
		</div>
	</div>
{/if}
