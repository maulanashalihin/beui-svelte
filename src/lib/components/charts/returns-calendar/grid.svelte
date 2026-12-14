<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ReturnsCalendarGridProps {
		/** Classes merged onto the grid. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import { cn } from '../../../utils';
	import { getReturnsCalendar } from './context.svelte';
	import { DOWN, ink, RING, same, signed, tint, UP, YEAR } from './utils';

	let { class: className, children }: ReturnsCalendarGridProps = $props();

	const ctx = getReturnsCalendar('ReturnsCalendarGrid');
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
	class={cn('@container relative grid gap-1', className)}
	style="grid-template-columns: 32px repeat(12, 1fr) 52px;"
	onpointerleave={() => ctx.setHover(null)}
>
	<span></span>
	{#each ctx.cols as c (c.name)}
		<span
			class={cn(
				'pb-1 text-center text-[11px] transition-colors duration-200',
				ctx.hot?.m === c.m ? 'text-foreground' : 'text-muted-foreground'
			)}
		>
			{c.initial}
		</span>
	{/each}
	<span
		class={cn(
			'pb-1 text-center text-[11px] transition-colors duration-200',
			ctx.hot?.m === YEAR ? 'text-foreground' : 'text-muted-foreground'
		)}
	>
		{ctx.t('year')}
	</span>

	{#each ctx.years as year, y (year)}
		<div class="contents">
			<span
				class={cn(
					'flex items-center justify-end pr-1.5 font-mono text-[11px] tabular-nums transition-colors duration-200',
					ctx.hot?.y === y ? 'text-foreground' : 'text-muted-foreground'
				)}
			>
				{`’${String(year).slice(2)}`}
			</span>

			{#each ctx.cols as col (col.name)}
				{@const m = col.m}
				{@const v = ctx.valueAt(y, m)}
				{@const i = y * 12 + m}
				{@const on = same(ctx.hot, y, m)}
				{@const isEnd = ctx.span ? i === ctx.span.lo || i === ctx.span.hi : same(ctx.pinned, y, m)}
				{@const dim = ctx.span
					? i < ctx.span.lo || i > ctx.span.hi
					: ctx.yearSpan
						? y < ctx.yearSpan.lo || y > ctx.yearSpan.hi
						: !!ctx.hot && !on && ctx.hot.y !== y && ctx.hot.m !== m}
				{@const lift = ctx.settled && on && ctx.canHover && !ctx.reduce ? 1.15 : 1}
				{@const sweeping = ctx.sweepRow === y && !ctx.reduce}
				<span
					class="relative block aspect-square w-full transition-opacity duration-200"
					style="opacity: {dim ? 0.35 : 1};"
				>
					<button
						type="button"
						data-return-cell="{y}-{m}"
						aria-describedby={on ? ctx.tooltipId : undefined}
						aria-label={ctx.t('monthCell', {
							month: ctx.months[m],
							year: String(year),
							value: signed(v, 1)
						})}
						aria-pressed={isEnd}
						onpointerenter={() => ctx.enter(y, m)}
						onfocus={() => ctx.enter(y, m)}
						onblur={() => ctx.setHover(null)}
						onclick={() => ctx.press(y, m)}
						onkeydown={ctx.clearOnEscape}
						class="absolute -inset-0.5 block rounded-[5px] outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.92]"
					>
						<span
							class={cn(
								'returns-cell pointer-events-none absolute inset-0.5 grid place-items-center rounded-[4px] font-mono text-[11px] font-medium tabular-nums',
								sweeping && 'returns-sweep'
							)}
							style="background: {tint(v, ctx.range, on)}; color: color-mix(in srgb, var(--foreground) {Math.round(85 + Math.min(Math.abs(v) / ctx.range, 1) * 15)}%, transparent); box-shadow: {isEnd ? RING : 'none'}; transition: background 150ms, box-shadow 150ms, transform {ctx.reduce ? 0 : 350}ms {EASE_OUT_CSS} {ctx.reduce || ctx.settled ? 0 : (y + m) * 20}ms, opacity 200ms {EASE_OUT_CSS} {ctx.reduce || ctx.settled ? 0 : (y + m) * 20}ms; opacity: {entered ? 1 : 0}; transform: scale({ctx.settled ? lift : entered ? 1 : 0.6}); {sweeping ? `animation-delay: {m * 35}ms;` : ''}"
						>
							<span
								class="pointer-events-none absolute inset-0 border-[1.5px]"
								style="border-radius: inherit; border-color: {v >= 0 ? UP : DOWN}; opacity: {on && !isEnd ? 1 : 0}; transition: opacity 120ms {EASE_OUT_CSS};"
							></span>
							{#if Math.abs(v) >= 4}
								<span class="hidden @min-[26.5rem]:inline">{Math.round(v)}</span>
							{/if}
						</span>
					</button>
				</span>
			{/each}

			<span
				class="relative block transition-opacity duration-200"
				style="opacity: {(ctx.span
					? y < Math.floor(ctx.span.lo / 12) || y > Math.floor(ctx.span.hi / 12)
					: ctx.yearSpan
						? y < ctx.yearSpan.lo || y > ctx.yearSpan.hi
						: ctx.hot && ctx.hot.y !== y)
					? 0.35
					: 1};"
			>
				<button
					type="button"
					data-return-cell="{y}-{YEAR}"
					aria-describedby={same(ctx.hot, y, YEAR) ? ctx.tooltipId : undefined}
					aria-label={ctx.t('yearCell', { year: String(year), value: signed(ctx.totals[y], 1) })}
					aria-pressed={ctx.yearSpan
						? y === ctx.yearSpan.lo || y === ctx.yearSpan.hi
						: same(ctx.pinned, y, YEAR)}
					onpointerenter={() => ctx.enter(y, YEAR)}
					onfocus={() => ctx.enter(y, YEAR)}
					onblur={() => ctx.setHover(null)}
					onclick={() => ctx.press(y, YEAR)}
					onkeydown={ctx.clearOnEscape}
					class="absolute -inset-0.5 block rounded-[5px] outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
				>
					<span
						class="pointer-events-none absolute inset-0.5 grid place-items-center rounded-[4px] font-mono text-[11px] font-medium tabular-nums"
						style="background: {same(ctx.hot, y, YEAR)
							? 'var(--background)'
							: 'color-mix(in srgb, var(--foreground) 6%, transparent)'}; color: {ink(
							ctx.totals[y] >= 0 ? UP : DOWN
						)}; box-shadow: {(ctx.yearSpan
							? y === ctx.yearSpan.lo || y === ctx.yearSpan.hi
							: same(ctx.pinned, y, YEAR))
							? RING
							: same(ctx.hot, y, YEAR)
								? 'inset 0 0 0 1px var(--border-strong)'
								: 'none'}; transition: background 150ms, box-shadow 150ms, opacity {ctx.reduce ? 0 : 400}ms {EASE_OUT_CSS} {ctx.reduce ? 0 : 20 * (y + 13)}ms; opacity: {entered ? 1 : 0};"
					>
						<span
							class="pointer-events-none absolute inset-0 border-[1.5px]"
							style="border-radius: inherit; border-color: {ctx.totals[y] >= 0 ? UP : DOWN}; opacity: {same(ctx.hot, y, YEAR) &&
							!(ctx.yearSpan
								? y === ctx.yearSpan.lo || y === ctx.yearSpan.hi
								: same(ctx.pinned, y, YEAR))
								? 1
								: 0}; transition: opacity 120ms {EASE_OUT_CSS};"
						></span>
						{signed(ctx.totals[y], 0)}%
					</span>
				</button>
			</span>
		</div>
	{/each}

	{@render children?.()}
</div>

<style>
	@keyframes returnspulse {
		0% {
			transform: scale(1);
		}
		30% {
			transform: scale(1.1);
		}
		100% {
			transform: scale(1);
		}
	}
	.returns-sweep {
		animation: returnspulse 0.36s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
</style>
