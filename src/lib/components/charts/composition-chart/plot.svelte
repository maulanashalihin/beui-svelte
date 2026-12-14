<script lang="ts" module>
	export interface CompositionChartPlotProps {
		/** Classes merged onto the plot wrapper. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { getCompositionChart } from './context.svelte';
	import { compositionArea } from './model';
	import CompositionTooltipContent from './tooltip-content.svelte';

	let { class: className }: CompositionChartPlotProps = $props();

	const ctx = getCompositionChart('CompositionChartPlot');
	const reduce = $derived(ctx.reduce);

	type BarState = { y: Spring<number>; h: Spring<number> };
	let bars = $state(new Map<string, BarState>());
	const cross = new Spring(0, { stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass, damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass });
	let crossInit = false;

	let pointerDriven = $state(false);
	let tooltipOpen = $state(false);
	let touching = $state(false);
	let plotEl = $state<HTMLDivElement | null>(null);
	const tooltipId = untrack(() => `beui-composition-${Math.random().toString(36).slice(2, 10)}`);

	const columns = $derived(ctx.columns);
	const rows = $derived(ctx.rows);
	const index = $derived(ctx.index);
	const column = $derived(ctx.column);

	// One spring pair per bar segment, keyed like React's motion.rects.
	$effect(() => {
		const cols = columns;
		const red = reduce;
		if (ctx.view !== 'bar') return;
		let changed = false;
		const next = new Map<string, BarState>();
		cols.forEach((col) => {
			if (!col.valid) return;
			for (const segment of col.segments) {
				const key = `${col.id}/${segment.id}`;
				const y = 100 - segment.offset - segment.share;
				const existing = untrack(() => bars.get(key));
				if (existing) {
					next.set(key, existing);
					if (red) {
						void existing.y.set(y, { instant: true });
						void existing.h.set(segment.share, { instant: true });
					} else {
						void existing.y.set(y, { instant: true });
						void existing.h.set(segment.share, { instant: true });
					}
				} else {
					const state = { y: new Spring(y, { stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass, damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass }), h: new Spring(segment.share, { stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass, damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass }) };
					next.set(key, state);
					changed = true;
				}
			}
		});
		if (changed || next.size !== untrack(() => bars.size)) bars = next;
	});

	$effect(() => {
		const target = columns.length ? ((index + 0.5) / columns.length) * 100 : 0;
		if (!crossInit) {
			crossInit = true;
			void cross.set(target, { instant: true });
		} else if (reduce || touching) {
			void cross.set(target, { instant: true });
		} else {
			void cross.set(target, { instant: true });
		}
	});

	$effect(() => {
		ctx.plotEl = plotEl;
		return () => {
			ctx.plotEl = null;
		};
	});

	function inspectPointer(event: PointerEvent) {
		const target = event.currentTarget as HTMLElement;
		const bounds = target.getBoundingClientRect();
		if (!bounds.width || !bounds.height || !columns.length) return;
		const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
		ctx.select(columns[Math.min(columns.length - 1, Math.floor(x * columns.length))].id);
	}
</script>

{#if !columns.length || !rows.length}
	<p class={cn('flex min-h-64 items-center justify-center text-sm text-muted-foreground', className)}>
		{ctx.t('empty')}
	</p>
{:else}
	<div class={cn('min-w-0 space-y-3', className)}>
		<div class="flex justify-between text-[11px] text-muted-foreground">
			<span>
				{column?.id}
					{#if !column?.valid}&nbsp;· {ctx.t('noData')}{/if}
			</span>
			<span class="font-mono">100%</span>
		</div>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			bind:this={plotEl}
			onpointerleave={() => (tooltipOpen = false)}
			class="relative h-64 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring sm:h-80"
			onpointerenter={(event) => {
				if (event.pointerType !== 'touch' && !event.buttons) {
					inspectPointer(event);
					tooltipOpen = true;
				}
			}}
			onpointerdown={(event) => {
				pointerDriven = true;
				if (event.pointerType === 'touch') touching = true;
				inspectPointer(event);
				tooltipOpen = true;
			}}
			onpointerup={() => {
				pointerDriven = false;
				touching = false;
			}}
			onpointercancel={() => {
				pointerDriven = false;
				touching = false;
				tooltipOpen = false;
			}}
			onpointermove={(event) => {
				if (event.pointerType === 'touch' ? event.buttons === 1 : ctx.canHover) {
					inspectPointer(event);
				}
			}}
		>
			<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" class="size-full overflow-visible">
				{#each [0, 25, 50, 75, 100] as y (y)}
					<line x1="0" x2="100" {y} y2={y} stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" class="text-border" />
				{/each}
				{#if ctx.view === 'area'}
					{#each rows as row, r (row.id)}
						<path
							d={compositionArea(columns, r)}
							fill={row.color}
							style="opacity: {ctx.highlight && ctx.highlight !== row.id ? 0.18 : 0.9}; transition: opacity 180ms {reduce ? '0ms' : ''};"
						/>
					{/each}
				{:else}
					{#each columns as col, i (col.id)}
						{#if col.valid}
							{#each col.segments as segment (segment.id)}
								{@const state = bars.get(`${col.id}/${segment.id}`)}
								<rect
									x={(i / columns.length) * 100 + 10 / columns.length}
									y={state ? state.y.current : 100 - segment.offset - segment.share}
									width={80 / columns.length}
									height={state ? Math.max(0, state.h.current) : segment.share}
									fill={segment.color}
									style="opacity: {ctx.highlight && ctx.highlight !== segment.id ? 0.18 : 0.9}; transition: opacity 180ms;"
								/>
							{/each}
						{/if}
					{/each}
				{/if}
				<line
					x1={cross.current}
					x2={cross.current}
					y1="0"
					y2="100"
					stroke="currentColor"
					stroke-width="1"
					vector-effect="non-scaling-stroke"
					stroke-dasharray="3 3"
					class="text-foreground/70"
				/>
			</svg>
			<input
				type="range"
				aria-label={ctx.t('inspect')}
				min={0}
				max={columns.length - 1}
				step={1}
				value={index}
				aria-valuetext={column?.id}
				aria-describedby={tooltipOpen ? tooltipId : undefined}
				onfocus={() => (tooltipOpen = true)}
				onblur={() => {
					pointerDriven = false;
					tooltipOpen = false;
				}}
				onpointerdown={() => (tooltipOpen = true)}
				onkeydown={(event) => {
					pointerDriven = false;
					if (event.key === 'Escape') tooltipOpen = false;
				}}
				onchange={(event) => {
					if (pointerDriven) return;
					ctx.select(columns[Number((event.currentTarget as HTMLInputElement).value)].id);
					tooltipOpen = true;
				}}
				class="absolute inset-0 h-full w-full cursor-crosshair opacity-0"
			/>
		</div>
		<Tooltip bind:open={tooltipOpen} followCursor id={tooltipId}>
			<TooltipAnchor el={plotEl} />
			<TooltipContent
				anchorPoint={{ x: columns.length ? (index + 0.5) / columns.length : 0.5, y: 0.3 }}
				side="top"
				class="max-w-[calc(100vw-1rem)]"
			>
				<CompositionTooltipContent />
			</TooltipContent>
		</Tooltip>
		<div class="flex justify-between gap-4 text-[11px] text-muted-foreground">
			<span>{columns[0].id}</span>
			<span>{columns.at(-1)?.id}</span>
		</div>
	</div>
{/if}
