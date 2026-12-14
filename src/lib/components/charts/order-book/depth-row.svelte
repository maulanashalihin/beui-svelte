<script lang="ts" module>
	import type { DepthLevel } from './model';

	export interface OrderBookDepthRowProps {
		/** The level to draw. */
		row: DepthLevel;
		/** Depth-bar fill, 0 to 1 of the deepest visible side. */
		fraction: number;
		/** Position from the best price outward, for the entrance stagger. */
		entranceIndex: number;
		/** Text color classes for the row (rose for asks, emerald for bids). */
		color: string;
		/** Formats the price cell. */
		formatPrice: (value: number) => string;
		/** Formats size and total cells. */
		formatSize: (value: number) => string;
		/** Reduced motion: no entrance, bar or flash animation. */
		reduce: boolean;
		/** True when this level is inside the inspected depth range. */
		inRange?: boolean;
		/** Called with true when the row is hovered or its price focused, false on blur. */
		onInspect?: (inspect: boolean) => void;
		/** Renders the price as a button. */
		onSelect?: () => void;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PANEL } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';

	let {
		row,
		fraction,
		entranceIndex,
		color,
		formatPrice,
		formatSize,
		reduce,
		inRange = false,
		onInspect,
		onSelect
	}: OrderBookDepthRowProps = $props();

	const bar = new Spring(untrack(() => (reduce ? fraction : fraction * 0.85)), {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});
	const opacity = new Tween(untrack(() => (reduce ? 1 : 0)), { easing: easeOut });
	const highlight = new Tween(0, { easing: easeOut });

	let prevSize = untrack(() => row.size);
	let entered = false;

	$effect(() => {
		if (!entered) {
			entered = true;
			if (!reduce) {
				void opacity.set(1, {
					duration: 180,
					delay: Math.min(entranceIndex, 8) * 25,
					easing: easeOut
				});
			}
		}
	});

	$effect(() => {
		const f = fraction;
		if (reduce) void bar.set(f, { instant: true });
		else void bar.set(f, { instant: true });
	});

	$effect(() => {
		const size = row.size;
		const changed = size !== prevSize;
		prevSize = size;
		if (!changed) return;
		if (reduce) {
			void highlight.set(0, { duration: 0 });
			return;
		}
		void highlight
			.set(0.1, { duration: 80, easing: easeOut })
			.then(() => highlight.set(0, { duration: 200, easing: easeOut }));
	});
</script>

<tr
	style="opacity: {opacity.current};"
	class={cn('group', color)}
	onpointerenter={onInspect ? () => onInspect(true) : undefined}
>
	<td class="relative h-8 px-4 py-0">
		<div
			aria-hidden="true"
			class="pointer-events-none absolute left-1 inset-y-px w-[calc(300%-8px)] overflow-hidden rounded-sm"
		>
			<div
				class="absolute inset-0 origin-right overflow-hidden rounded-sm"
				style="transform: scaleX({bar.current});"
			>
				<div class="absolute inset-0 bg-current opacity-[0.12]"></div>
			</div>
			<div class="absolute inset-0 bg-current" style="opacity: {highlight.current};"></div>
			<div
				class={cn(
					'absolute inset-0 bg-current transition-opacity duration-150',
					inRange ? 'opacity-[0.08]' : 'opacity-0 group-hover:opacity-[0.05]'
				)}
			></div>
		</div>
		{#if onSelect}
			<button
				type="button"
				onclick={onSelect}
				onfocus={() => onInspect?.(true)}
				onblur={() => onInspect?.(false)}
				class="relative rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
			>
				{formatPrice(row.price)}
			</button>
		{:else}
			<span class="relative">{formatPrice(row.price)}</span>
		{/if}
	</td>
	<td class="relative px-4 py-0 text-right text-foreground">{formatSize(row.size)}</td>
	<td class="relative px-4 py-0 text-right text-muted-foreground">{formatSize(row.total)}</td>
</tr>
