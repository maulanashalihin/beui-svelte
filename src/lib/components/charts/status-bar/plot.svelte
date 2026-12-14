<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface StatusBarPlotProps {
		/** Classes merged onto the root element. */
		class?: string;
		/** Customize segment height and roundness independently of the 44px hit area. */
		barClass?: string;
		/** Show the first and last segment labels under the bar. Default: true */
		showLabels?: boolean;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { useInView } from '../../../hooks/use-in-view.svelte';
	import { cn } from '../../../utils';
	import { useElementWidth } from '../xy/use-width.svelte';
	import { useStatusBar } from './context.svelte';
	import Segment from './segment.svelte';

	let {
		class: className,
		barClass,
		showLabels = true,
		children
	}: StatusBarPlotProps = $props();

	const ctx = useStatusBar();

	// Spread a short entrance across the entire history, even with hundreds of periods.
	const ENTRANCE_SPAN = 0.18;

	let plotEl = $state<HTMLDivElement | null>(null);
	const measured = useElementWidth(() => plotEl);
	$effect(() => {
		ctx.setPlotEl(plotEl);
		ctx.setGeometry({ width: measured.width, height: 44 });
	});
	const inViewHook = useInView(() => plotEl, { once: true, amount: 0.4 });
	const revealed = $derived(inViewHook.current);

	// Focus from a mouse click is incidental: it must not pin the tooltip open
	// once the pointer leaves. Focus from the keyboard keeps it open.
	let pointerDriven = false;
	let focused = false;
	let lastPointerId: string | null = null;

	const index = $derived(Math.max(ctx.activeIndex, 0));
	const row = $derived(ctx.rows[index]);

	function inspectPointer(event: PointerEvent & { currentTarget: HTMLInputElement }) {
		const bounds = event.currentTarget.getBoundingClientRect();
		if (!bounds.width) return;
		const fraction = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
		const id = ctx.rows[Math.min(ctx.rows.length - 1, Math.floor(fraction * ctx.rows.length))].datum.id;
		ctx.setActive(id);
		if (lastPointerId !== id) ctx.setTooltipOpen(true);
		lastPointerId = id;
	}
</script>

{#if !ctx.rows.length}
	<p class={cn('py-4 text-sm text-muted-foreground', className)}>{ctx.t('empty')}</p>
{:else}
	<div data-slot="status-bar-plot" class={cn('min-w-0 space-y-1.5', className)}>
		<div
			bind:this={plotEl}
			class="relative h-11 rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
		>
			<div aria-hidden="true" class="flex h-full items-center gap-0.5 sm:gap-1">
				{#each ctx.rows as entry, i (entry.datum.id)}
					<Segment
						id={entry.datum.id}
						statusId={entry.status.id}
						color={entry.status.color}
						active={ctx.tooltipOpen && ctx.activeIndex === i}
						delay={ctx.reduce ? 0 : (i / Math.max(ctx.rows.length - 1, 1)) * ENTRANCE_SPAN}
						{revealed}
						reduce={ctx.reduce}
						barClass={barClass}
					/>
				{/each}
			</div>
			<input
				type="range"
				aria-label={ctx.t('inspect', { label: ctx.label })}
				min={0}
				max={ctx.rows.length - 1}
				step={1}
				value={index}
				aria-valuetext={[row.datum.label, row.status.label, row.datum.description]
					.filter(Boolean)
					.join('. ')}
				aria-describedby={ctx.tooltipOpen && ctx.activeIndex >= 0 ? ctx.tooltipId : undefined}
				class="absolute inset-0 m-0 h-full w-full cursor-crosshair opacity-0"
				onfocus={() => {
					focused = true;
					if (!pointerDriven) {
						ctx.setActive(row.datum.id);
						ctx.setTooltipOpen(true);
					}
				}}
				onblur={() => {
					focused = false;
					pointerDriven = false;
					ctx.setTooltipOpen(false);
				}}
				onpointerenter={(event) => {
					if (ctx.canHover && event.pointerType !== 'touch') inspectPointer(event);
				}}
				onpointermove={(event) => {
					if (
						event.pointerType === 'touch' ? event.buttons === 1 : ctx.canHover || event.buttons === 1
					)
						inspectPointer(event);
				}}
				onpointerleave={() => {
					lastPointerId = null;
					if (!focused || pointerDriven) ctx.setTooltipOpen(false);
				}}
				onpointerdown={(event) => {
					pointerDriven = true;
					lastPointerId = null;
					inspectPointer(event);
				}}
				onpointercancel={() => {
					pointerDriven = false;
					ctx.setTooltipOpen(false);
				}}
				onclick={() => {
					// Native range changes finish before click. Release the pointer
					// guard so subsequent assistive-technology changes are accepted.
					pointerDriven = false;
				}}
				onkeydown={(event) => {
					pointerDriven = false;
					if (event.key === 'Escape') ctx.setTooltipOpen(false);
					else if (
						['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)
					)
						ctx.setTooltipOpen(true);
				}}
				onchange={(event) => {
					// Native thumb travel differs from equal-width bars. Pointer hit
					// testing owns pointer gestures; the range owns keyboard and AT input.
					if (pointerDriven) return;
					const next = ctx.rows[Number(event.currentTarget.value)];
					if (next) {
						ctx.setActive(next.datum.id);
						ctx.setTooltipOpen(true);
					}
				}}
			/>
		</div>
		{#if showLabels}
			<div class="flex justify-between gap-4 text-xs text-muted-foreground">
				<span>{ctx.rows[0].datum.label}</span>
				<span>{ctx.rows[ctx.rows.length - 1].datum.label}</span>
			</div>
		{/if}
		{#if children}{@render children()}{/if}
	</div>
{/if}
