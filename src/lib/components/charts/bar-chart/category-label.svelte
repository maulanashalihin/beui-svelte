<script lang="ts" module>
	export interface BarChartCategoryLabelProps {
		/** Category label text. */
		text: string;
		/** `bottom` labels slide along x under vertical bars; `side` labels along y beside horizontal bars. */
		mode: 'bottom' | 'side';
		/** Target slot position along the band axis, in px. */
		position: number;
		/** Span width in px (bottom mode borrows neighbouring slots). */
		width: number;
		/** Line height in px (side mode aligns one text line per slot). */
		lineHeight?: number;
		/** Hidden by the label stride (keeps its slot, invisible). */
		invisible: boolean;
		/** Whether reduced motion is active (the label jumps instead of gliding). */
		reduce: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { cn } from '../../../utils';

	let {
		text,
		mode,
		position,
		width,
		lineHeight,
		invisible,
		reduce
	}: BarChartCategoryLabelProps = $props();

	const at = new Spring(untrack(() => position), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		const next = position;
		if (reduce) void at.set(next, { instant: true });
		else at.target = next;
	});
</script>

{#if mode === 'bottom'}
	<span
		aria-hidden="true"
		class={cn(
			'absolute top-0 left-0 truncate px-0.5 text-center text-[11px] text-muted-foreground',
			invisible && 'invisible'
		)}
		style="width: {width}px; transform: translateX({at.current}px)"
	>
		{text}
	</span>
{:else}
	<span
		aria-hidden="true"
		class={cn(
			'pointer-events-none absolute top-0 left-0 truncate pr-3 text-right text-xs text-muted-foreground',
			invisible && 'invisible'
		)}
		style="width: {width}px; line-height: {lineHeight}px; transform: translateY({at.current}px)"
	>
		{text}
	</span>
{/if}
