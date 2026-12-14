<script lang="ts" module>
	import type { XYRow } from './model';

	export type { XYRow };

	export interface XYLegendProps {
		/** Normalized series rows to list. */
		rows: readonly XYRow[];
		/** Series ids currently hidden. */
		hidden: readonly string[];
		/** Called with a series id when its entry is toggled. */
		onToggle: (id: string) => void;
		/** Called with a series id on hover/focus, or `null` on leave/blur. */
		onHover: (id: string | null) => void;
		/** Whether the device has a true hover (mouse / trackpad). */
		canHover: boolean;
		/** Accessible name of the legend list. */
		label: string;
		/** Classes merged onto the legend element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let {
		rows,
		hidden,
		onToggle,
		onHover,
		canHover,
		label,
		class: className
	}: XYLegendProps = $props();
</script>

<!-- Each entry is a toggle: pressed means the series is drawn. -->
<ul aria-label={label} class={cn('flex flex-wrap items-center gap-x-1 gap-y-1 text-xs', className)}>
	{#each rows as row (row.id)}
		{@const shown = !hidden.includes(row.id)}
		<li>
			<button
				type="button"
				aria-pressed={shown}
				onclick={() => onToggle(row.id)}
				onpointerenter={() => {
					if (canHover && shown) onHover(row.id);
				}}
				onpointerleave={() => onHover(null)}
				onfocus={() => {
					if (shown) onHover(row.id);
				}}
				onblur={() => onHover(null)}
				class={cn(
					'flex min-h-9 items-center gap-2 rounded-md px-2 text-muted-foreground transition-[color,opacity] duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
					!shown && 'opacity-50'
				)}
			>
				<span
					aria-hidden="true"
					class="size-2.5 shrink-0 rounded-full border-2 transition-colors duration-150"
					style="border-color: {row.color}; background-color: {shown
						? row.color
						: 'transparent'}"
				></span>
				<span class={cn(!shown && 'line-through decoration-muted-foreground/60')}>
					{row.name}
				</span>
			</button>
		</li>
	{/each}
</ul>
