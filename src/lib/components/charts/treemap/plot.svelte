<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TreemapTile } from './model';

	export interface TreemapPlotProps {
		/** Sets the plot height; default 20rem. The layout follows its measured dimensions. */
		class?: string;
		/** Classes merged onto every tile button. */
		tileClass?: string;
		/** Return presentation content only; each tile already owns its button and accessible name. */
		renderTile?: Snippet<[TreemapTile]>;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { useElementSize } from '../xy/use-width.svelte';
	import { getTreemap } from './context.svelte';
	import TreemapCell from './tile.svelte';

	let { class: className, tileClass, renderTile }: TreemapPlotProps = $props();

	const ctx = getTreemap('TreemapPlot');
	let plotEl = $state<HTMLDivElement | null>(null);
	let focusedId = $state<string | null>(null);

	$effect(() => {
		ctx.plotEl = plotEl;
		return () => {
			ctx.plotEl = null;
		};
	});

	useElementSize(
		() => plotEl,
		(next) => ctx.setSize(next)
	);

	// A focused tile that leaves the data hands focus to the tab stop.
	$effect(() => {
		const id = focusedId;
		if (!id || ctx.tiles.some((tile) => tile.id === id)) return;
		focusedId = null;
		const lost = document.activeElement;
		if (lost === document.body || lost === document.querySelector('body')) {
			const replacement = ctx.tiles[ctx.cursor.activeIndex];
			if (replacement) ctx.buttons.get(replacement.id)?.focus();
			else plotEl?.focus();
		}
	});

	function onKeyDown(event: KeyboardEvent) {
		const target = event.target;
		if (!(target instanceof HTMLButtonElement)) return;
		const id = target.dataset.treemapTile;
		const current = ctx.tiles.find((tile) => tile.id === id);
		if (!current) return;
		if (event.key === 'Escape') {
			ctx.setTooltipOpen(false);
			return;
		}
		if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		let next = current;
		if (event.key === 'Home') next = ctx.tiles[0];
		else if (event.key === 'End') next = ctx.tiles[ctx.tiles.length - 1];
		else {
			const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
			const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
			const cx = current.x + current.width / 2;
			const cy = current.y + current.height / 2;
			let best = Number.POSITIVE_INFINITY;
			for (const tile of ctx.tiles) {
				const dx = tile.x + tile.width / 2 - cx;
				const dy = tile.y + tile.height / 2 - cy;
				const forward = (horizontal ? dx : dy) * direction;
				const cross = Math.abs(horizontal ? dy : dx);
				const score = forward + cross * 2;
				if (forward > 0.01 && score < best) {
					next = tile;
					best = score;
				}
			}
		}
		ctx.setTooltipOpen(true);
		if (next.id === current.id) ctx.setActive(current.id);
		else ctx.buttons.get(next.id)?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={plotEl}
	role="group"
	aria-label={ctx.t('tiles')}
	tabindex={-1}
	data-slot="treemap-plot"
	class={cn(
		'relative h-80 w-full min-w-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring',
		className
	)}
	onkeydown={onKeyDown}
	onfocus={(event) => {
		if (event.target instanceof HTMLButtonElement)
			focusedId = event.target.dataset.treemapTile ?? null;
	}}
	onblur={(event) => {
		if (!event.currentTarget.contains(event.relatedTarget as Node)) {
			focusedId = null;
			ctx.setTooltipOpen(false);
		}
	}}
	onpointerleave={() => ctx.setTooltipOpen(false)}
>
	{#each ctx.tiles as tile (tile.id)}
		<TreemapCell {tile} class={tileClass} {renderTile} />
	{/each}
	{#if !ctx.tiles.length}
		<p class="flex h-full items-center justify-center text-sm text-muted-foreground">
			{ctx.items.length ? ctx.t('noPositive') : ctx.t('empty')}
		</p>
	{/if}
</div>
