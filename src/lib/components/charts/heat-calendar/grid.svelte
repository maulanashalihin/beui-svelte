<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface HeatCalendarGridProps {
		/** Classes merged onto the grid. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import { cn } from '../../../utils';
	import { getHeatCalendar } from './context.svelte';
	import { DAYS, GAP, LIFT, MONTH_ROW, PITCH } from './utils';

	let { class: className, children }: HeatCalendarGridProps = $props();

	const ctx = getHeatCalendar('HeatCalendarGrid');
	let entered = $state(false);
	onMount(() => {
		const raf = requestAnimationFrame(() => (entered = true));
		return () => cancelAnimationFrame(raf);
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={ctx.gridEl}
	bind:clientWidth={ctx.gridWidth}
	bind:clientHeight={ctx.gridHeight}
	class={cn('relative grid', className)}
	style="width: {ctx.weeks * PITCH - GAP}px; max-width: 100%; grid-template-columns: repeat({ctx.weeks}, minmax(0, 1fr)); grid-template-rows: {MONTH_ROW}px repeat(7, auto); gap: {GAP}px;"
	onpointerleave={() => ctx.setHover(null)}
>
	{#each ctx.cols as c (c.id)}
		{#if c.label}
			<span
				class={cn(
					'whitespace-nowrap text-[11px] leading-none transition-colors duration-200',
					ctx.hotMonth === c.m ? 'text-foreground' : 'text-muted-foreground'
				)}
				style="grid-column: {c.w + 1}; grid-row: 1;"
			>
				{c.label}
			</span>
		{/if}
	{/each}
	{#each ctx.cols as col (col.id)}
		{#each DAYS as day (day.id)}
			{@const w = col.w}
			{@const d = day.d}
			{#if !ctx.future(w, d)}
				{@const date = ctx.dateOf(w, d)}
				{@const v = ctx.level(w, d)}
				{@const b = ctx.bucket(v)}
				{@const i = w * 7 + d}
				{@const on = ctx.hot?.w === w && ctx.hot?.d === d}
				{@const isEnd = ctx.span ? i === ctx.span.lo || i === ctx.span.hi : ctx.pinned?.w === w && ctx.pinned?.d === d}
				{@const dim = (ctx.step !== null && ctx.step !== b) || (ctx.span !== null && (i < ctx.span.lo || i > ctx.span.hi))}
				{@const dist = ctx.hot ? Math.max(Math.abs(ctx.hot.w - w), Math.abs(ctx.hot.d - d)) : 9}
				{@const lift = ctx.reduce || !ctx.canHover ? 1 : dist === 0 ? LIFT[0] : ctx.canHover && dist < LIFT.length ? LIFT[dist] : 1}
				{@const scaleVal = !entered ? 0.4 : ctx.settled ? lift : 1}
				{@const delay = ctx.reduce ? 0 : ctx.settled ? Math.min(dist, 3) * 30 : (w + d) * 18}
				<span
					class="relative block aspect-square w-full transition-opacity duration-200"
					style="grid-column: {w + 1}; grid-row: {d + 2}; opacity: {dim ? 0.25 : 1}; z-index: {lift > 1 ? LIFT.length - dist : 0};"
				>
					<button
						type="button"
						aria-label={date
							? ctx.t('cell', { count: ctx.count(v), unit: ctx.unit, date: ctx.formats.day.format(date) })
							: ctx.t('cellUndated', { count: ctx.count(v), unit: ctx.unit })}
						data-heat-cell="{w}-{d}"
						aria-pressed={isEnd}
						aria-describedby={on ? ctx.tooltipId : undefined}
						onpointerenter={() => ctx.setHover({ w, d })}
						onfocus={() => ctx.setHover({ w, d })}
						onblur={() => ctx.setHover(null)}
						onclick={() => ctx.select({ w, d })}
						onkeydown={(e) => {
							if (e.key === 'Escape') ctx.clear();
						}}
						class="absolute -inset-0.5 block rounded-[5px] outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
					>
						<span
							class="pointer-events-none absolute inset-0.5 block rounded-[4px]"
							style="background: {ctx.fill(b)}; box-shadow: {isEnd
								? '0 0 0 2px var(--background), 0 0 0 3.5px var(--foreground)'
								: 'none'}; transition: box-shadow 150ms, transform {ctx.reduce ? 0 : 350}ms {EASE_OUT_CSS} {delay}ms, opacity {ctx.reduce ? 0 : 200}ms {EASE_OUT_CSS} {delay}ms; opacity: {entered ? 1 : 0}; transform: scale({scaleVal});"
						>
							<span
								class="pointer-events-none absolute inset-0 block border-[1.5px]"
								style="border-radius: inherit; border-color: color-mix(in srgb, var(--foreground) 55%, transparent); opacity: {on && !isEnd ? 1 : 0}; transition: opacity 120ms {EASE_OUT_CSS};"
							></span>
						</span>
					</button>
				</span>
			{/if}
		{/each}
	{/each}

	{@render children?.()}
</div>
