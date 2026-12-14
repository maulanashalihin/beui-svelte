<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { PlacedSegment } from './model';

	export type { PlacedSegment };

	export interface DonutChartLegendRowProps {
		/** The segment this row describes. */
		segment: PlacedSegment;
		/** Row position, for the share-bar stagger and arrow navigation. */
		index: number;
		/** Total row count, for wrapping arrow navigation. */
		count: number;
		/** Whether this segment is focused. */
		focused: boolean;
		/** Whether a select handler is provided (the row is then `aria-pressed`). */
		hasSelect: boolean;
		/** Whether this segment is the selected one. */
		selected: boolean;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Whether the device has a true hover (mouse / trackpad). */
		canHover: boolean;
		/** Focus a segment by id, or clear with `null`. */
		setActive: (id: string | null) => void;
		/** Called when the row is clicked. */
		onSelect?: (id: string) => void;
		/** Formats values in the trailing readout. */
		formatValue: (value: number) => string;
		/** Extra line under the name, such as terms or a note. */
		renderDetail?: Snippet<[PlacedSegment]>;
		/** Trailing value. Defaults to the share and formatted value. */
		renderValue?: Snippet<[PlacedSegment]>;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { cn } from '../../../utils';

	let {
		segment,
		index,
		count,
		focused,
		hasSelect,
		selected,
		reduce,
		canHover,
		setActive,
		onSelect,
		formatValue,
		renderDetail,
		renderValue
	}: DonutChartLegendRowProps = $props();

	const shareBar = new Spring(untrack(() => 0), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	let timer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		const target = segment.share;
		if (reduce) {
			void shareBar.set(target, { instant: true });
			return;
		}
		if (timer) clearTimeout(timer);
		timer = setTimeout(
			() => {
				shareBar.target = target;
			},
			(0.2 + index * 0.06) * 1000
		);
		return () => {
			if (timer) clearTimeout(timer);
		};
	});
</script>

<li>
	<button
		type="button"
		data-donut-legend
		aria-pressed={hasSelect ? selected : undefined}
		onclick={() => onSelect?.(segment.id)}
		onpointerenter={canHover ? () => setActive(segment.id) : undefined}
		onpointerleave={canHover ? () => setActive(null) : undefined}
		onfocus={() => setActive(segment.id)}
		onblur={() => setActive(null)}
		onkeydown={(event) => {
			const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
			if (!step) return;
			event.preventDefault();
			const rows = event.currentTarget
				.closest('ul')
				?.querySelectorAll<HTMLButtonElement>('[data-donut-legend]');
			rows?.[(index + step + count) % count]?.focus();
		}}
		class={cn(
			'w-full rounded-xl px-3 py-2 text-left outline-none transition-colors duration-150',
			'focus-visible:ring-2 focus-visible:ring-ring',
			focused ? 'bg-muted' : 'hover:bg-muted/60',
			selected && 'ring-1 ring-border'
		)}
	>
		<span class="flex items-center gap-3">
			<span
				aria-hidden="true"
				class="size-2.5 shrink-0 rounded-full"
				style="background-color: {segment.color}"
			></span>
			<span class="min-w-0 flex-1 truncate text-sm font-medium">{segment.name}</span>
			<span class="shrink-0 text-right text-sm tabular-nums">
				{#if renderValue}
					{@render renderValue(segment)}
				{:else}
					<span class="font-medium">{(segment.share * 100).toFixed(1)}%</span>
					<span class="ml-2 text-muted-foreground">{formatValue(segment.value)}</span>
				{/if}
			</span>
		</span>
		{#if renderDetail}
			<span class="mt-0.5 block pl-5.5 text-xs text-muted-foreground">
				{@render renderDetail(segment)}
			</span>
		{/if}
		<span aria-hidden="true" class="mt-2 ml-5.5 block h-1 overflow-hidden rounded-full bg-muted">
			<span
				class="block h-full origin-left rounded-full"
				style="background-color: {segment.color}; transform: scaleX({shareBar.current})"
			></span>
		</span>
	</button>
</li>
