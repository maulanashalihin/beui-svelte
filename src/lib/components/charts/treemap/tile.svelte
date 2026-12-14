<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TreemapTile } from './model';

	export interface TreemapCellProps {
		/** The tile to draw (geometry in px of the measured plot). */
		tile: TreemapTile;
		/** Classes merged onto the tile button. */
		class?: string;
		/** Return presentation content only; each tile already owns its button and accessible name. */
		renderTile?: Snippet<[TreemapTile]>;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { getTreemap } from './context.svelte';

	let { tile, class: className, renderTile }: TreemapCellProps = $props();

	const ctx = getTreemap('TreemapCell');

	const opts = { stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass, damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass };
	const px = new Spring(untrack(() => (tile.x / ctx.size.width) * 100), opts);
	const py = new Spring(untrack(() => (tile.y / ctx.size.height) * 100), opts);
	const pw = new Spring(untrack(() => (tile.width / ctx.size.width) * 100), opts);
	const ph = new Spring(untrack(() => (tile.height / ctx.size.height) * 100), opts);
	const opacity = new Tween(untrack(() => (ctx.reduce ? 1 : 0)), { easing: easeOut });

	$effect(() => {
		const t = tile;
		const s = ctx.size;
		const red = ctx.reduce;
		const targets: Array<[Spring<number>, number]> = [
			[px, (t.x / s.width) * 100],
			[py, (t.y / s.height) * 100],
			[pw, (t.width / s.width) * 100],
			[ph, (t.height / s.height) * 100]
		];
		for (const [spring, value] of targets) {
			if (red) void spring.set(value, { instant: true });
			else void spring.set(value, { instant: true });
		}
	});

	$effect(() => {
		if (!ctx.reduce) void opacity.set(1, { duration: 180, easing: easeOut });
	});

	const selected = $derived(ctx.tooltipOpen && ctx.active?.id === tile.id);
	const showLabel = $derived(tile.width >= 52 && tile.height >= 32);
	const showValue = $derived(tile.width >= 70 && tile.height >= 56);

	function register(node: HTMLButtonElement, id: string) {
		ctx.registerButton(id, node);
		return {
			update(next: string) {
				if (next !== id) {
					ctx.registerButton(id, null);
					ctx.registerButton(next, node);
					id = next;
				}
			},
			destroy() {
				ctx.registerButton(id, null);
			}
		};
	}
</script>

<button
	type="button"
	use:register={tile.id}
	data-treemap-tile={tile.id}
	tabindex={ctx.tiles[ctx.cursor.activeIndex]?.id === tile.id ? 0 : -1}
	aria-label={[
		tile.path.join(' / '),
		ctx.formatValue(tile.value),
		ctx.t('ofTotal', { share: (tile.share * 100).toFixed(1) }),
		tile.description
	]
		.filter(Boolean)
		.join('. ')}
	aria-describedby={selected ? ctx.tooltipId : undefined}
	class={cn(
		'absolute overflow-hidden border-2 border-background text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white',
		className
	)}
	style="left: {px.current}%; top: {py.current}%; width: {pw.current}%; height: {ph.current}%; background-color: {tile.color}; color: {tile.textColor}; border-radius: 8px; opacity: {opacity.current};"
	onpointerenter={(event) => {
		if (ctx.canHover && event.pointerType !== 'touch') {
			ctx.setActive(tile.id);
			ctx.setTooltipOpen(true);
		}
	}}
	onpointermove={(event) => {
		if (event.pointerType === 'touch' ? event.buttons === 1 : ctx.canHover) {
			ctx.setActive(tile.id);
			ctx.setTooltipOpen(true);
		}
	}}
	onpointerdown={() => {
		ctx.setActive(tile.id);
		ctx.setTooltipOpen(true);
	}}
	onclick={() => {
		ctx.setActive(tile.id);
		ctx.setTooltipOpen(true);
	}}
	onfocus={() => {
		ctx.cursor.moveTo(tile.id);
		ctx.setActive(tile.id);
		ctx.setTooltipOpen(true);
	}}
>
	<span
		aria-hidden="true"
		class="absolute inset-x-2 top-2 min-w-0 sm:inset-x-3 sm:top-3"
	>
		{#if renderTile}
			{@render renderTile(tile)}
		{:else if showLabel}
			<span class="block truncate text-xs font-medium sm:text-sm">{tile.label}</span>
			{#if showValue}
				<span class="mt-1 block truncate font-mono text-[11px] tabular-nums opacity-80 sm:text-xs">
					{ctx.formatValue(tile.value)}
				</span>
			{/if}
		{/if}
	</span>
	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 bg-white/10"
		style="opacity: {selected ? 1 : 0}; transition: opacity 100ms {ctx.reduce ? '0ms' : ''};"
	></span>
</button>
