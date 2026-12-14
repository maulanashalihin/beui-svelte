<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface VolumeProfilePlotProps {
		/** Classes merged onto the plot row; set its height here. */
		class?: string;
		/** Classes merged onto each volume bar. */
		barClass?: string;
		/** Plot height is set by className; default 20rem. */
		showAxes?: boolean;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { cn } from '../../../utils';
	import { getVolumeProfile } from './context.svelte';

	let {
		class: className,
		barClass,
		showAxes = true,
		children
	}: VolumeProfilePlotProps = $props();

	const ctx = getVolumeProfile('VolumeProfilePlot');
	const springOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	let plotEl = $state<HTMLDivElement | null>(null);
	let pointerDriven = $state(false);
	let focused = $state(false);
	let lastPointerId = $state<string | null>(null);

	$effect(() => {
		ctx.plotEl = plotEl;
		return () => {
			ctx.plotEl = null;
		};
	});

	type BarState = { scale: Spring<number> };
	let bars = $state(new Map<string, BarState>());

	$effect(() => {
		const rows = ctx.rows;
		const red = ctx.reduce;
		let changed = false;
		const next = new Map<string, BarState>();
		for (const item of rows) {
			const existing = untrack(() => bars.get(item.id));
			if (existing) {
				next.set(item.id, existing);
				if (red) void existing.scale.set(item.proportion, { instant: true });
				else void existing.scale.set(item.proportion, { instant: true });
			} else {
				const st: BarState = { scale: new Spring(red ? item.proportion : 0, springOpts) };
				next.set(item.id, st);
				changed = true;
				if (!red) void st.scale.set(item.proportion, { instant: true });
			}
		}
		if (changed || next.size !== untrack(() => bars.size)) bars = next;
	});

	const index = $derived(Math.max(ctx.activeIndex, 0));
	const row = $derived(ctx.rows[index]);

	const rows = $derived(ctx.rows);

	function inspect(event: PointerEvent) {
		const target = event.currentTarget as HTMLElement;
		const bounds = target.getBoundingClientRect();
		if (!bounds.height) return;
		const fraction = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
		const match =
			rows.find((item) => fraction >= item.top && fraction <= item.top + item.height) ??
			rows.reduce((nearest, item) =>
				Math.abs(item.center - fraction) < Math.abs(nearest.center - fraction) ? item : nearest
			);
		ctx.setActive(match.id);
		if (lastPointerId !== match.id) ctx.setTooltipOpen(true);
		lastPointerId = match.id;
	}
</script>

{#if !rows.length}
	<p class={cn('py-12 text-center text-sm text-muted-foreground', className)}>{ctx.t('empty')}</p>
{:else}
	<div data-slot="volume-profile-plot" class={cn('min-w-0', showAxes && 'pb-6')}>
		<div class={cn('flex h-80 min-w-0 gap-3', className)}>
			{#if showAxes}
				<div
					aria-hidden="true"
					class="relative shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground sm:text-xs"
				>
					{#each [1, 0.75, 0.5, 0.25, 0] as position (position)}
						<span>
							<span class="invisible block">
								{ctx.formatPrice(ctx.priceLow + (ctx.priceHigh - ctx.priceLow) * position)}
							</span>
							<span
								class="absolute right-0 -translate-y-1/2"
								style="top: {(1 - position) * 100}%;"
							>
								{ctx.formatPrice(ctx.priceLow + (ctx.priceHigh - ctx.priceLow) * position)}
							</span>
						</span>
					{/each}
				</div>
			{/if}
			<div
				bind:this={plotEl}
				class="relative min-w-0 flex-1 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
			>
				<div aria-hidden="true" class="pointer-events-none absolute inset-0">
					{#each [0, 0.25, 0.5, 0.75, 1] as position (position)}
						<span
							class="absolute inset-y-0 border-l border-border/60"
							style="left: {position * 100}%;"
						></span>
					{/each}
					{#each rows as item, i (item.id)}
						{@const st = bars.get(item.id)}
						<div
							data-volume-bin={item.id}
							data-poc={item.isPoc || undefined}
							data-value-area={item.inValueArea || undefined}
							class="absolute inset-x-0 overflow-hidden py-px"
							style="top: {item.top * 100}%; height: {item.height * 100}%;"
						>
							<div
								class={cn('h-full w-full rounded-r-sm', barClass)}
								style="background-color: {item.isPoc ? ctx.pocColor : ctx.color}; transform-origin: left; transform: scaleX({st ? st.scale.current : item.proportion}); opacity: {item.isPoc || item.inValueArea || !ctx.valueArea ? 0.9 : 0.3}; transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);"
							></div>
							<div
								class="absolute inset-0 bg-foreground/5"
								style="opacity: {ctx.tooltipOpen && ctx.activeIndex === i ? 1 : 0}; transition: opacity 100ms cubic-bezier(0.16, 1, 0.3, 1);"
							></div>
							{#if item.isPoc}
								<span
									class="absolute inset-x-0 top-1/2 border-t border-dashed"
									style="border-color: {ctx.pocColor};"
								>
									<span
										class="absolute right-0 -translate-y-1/2 rounded-full bg-background px-1.5 py-px font-mono text-[11px] leading-none font-medium text-foreground"
									>
										{ctx.t('pocBadge')}
									</span>
								</span>
							{/if}
						</div>
					{/each}
				</div>
				<input
					type="range"
					min={0}
					max={rows.length - 1}
					step={1}
					value={index}
					aria-label={ctx.t('inspect', { label: ctx.label })}
					aria-orientation="vertical"
					aria-valuetext={row ? ctx.describe(row) : undefined}
					aria-describedby={ctx.tooltipOpen && ctx.activeIndex >= 0 ? ctx.tooltipId : undefined}
					class="absolute inset-0 m-0 h-full w-full cursor-crosshair opacity-0"
					style="writing-mode: vertical-lr; direction: rtl; touch-action: pan-x;"
					onfocus={() => {
						focused = true;
						if (!pointerDriven && row) {
							ctx.setActive(row.id);
							ctx.setTooltipOpen(true);
						}
					}}
					onblur={() => {
						focused = false;
						pointerDriven = false;
						ctx.setTooltipOpen(false);
					}}
					onpointerenter={(event) => {
						if (ctx.canHover && event.pointerType !== 'touch') inspect(event);
					}}
					onpointermove={(event) => {
						if (
							event.pointerType === 'touch'
								? event.buttons === 1
								: ctx.canHover || event.buttons === 1
						)
							inspect(event);
					}}
					onpointerleave={() => {
						lastPointerId = null;
						if (!focused || pointerDriven) ctx.setTooltipOpen(false);
					}}
					onpointerdown={(event) => {
						pointerDriven = true;
						lastPointerId = null;
						inspect(event);
					}}
					onpointercancel={() => {
						pointerDriven = false;
						ctx.setTooltipOpen(false);
					}}
					onclick={() => {
						pointerDriven = false;
					}}
					onkeydown={(event) => {
						pointerDriven = false;
						if (event.key === 'Escape') ctx.setTooltipOpen(false);
						else if (
							['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
								event.key
							)
						) {
							if (ctx.activeIndex < 0 && row) ctx.setActive(row.id);
							ctx.setTooltipOpen(true);
						}
					}}
					onchange={(event) => {
						if (pointerDriven) return;
						const next = rows[Number((event.currentTarget as HTMLInputElement).value)];
						if (next) {
							ctx.setActive(next.id);
							ctx.setTooltipOpen(true);
						}
					}}
				/>
				{#if showAxes}
					<div
						aria-hidden="true"
						class="absolute inset-x-0 top-full mt-2 flex justify-between font-mono text-[11px] tabular-nums text-muted-foreground sm:text-xs"
					>
						<span>0</span>
						<span>{ctx.formatVolume(ctx.maxVolume / 2)}</span>
						<span>{ctx.formatVolume(ctx.maxVolume)}</span>
					</div>
				{/if}
				{@render children?.()}
			</div>
		</div>
	</div>
{/if}
