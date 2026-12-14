<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { PlacedSegment } from './model';

	export type { PlacedSegment };

	export interface DonutChartCenterProps {
		/**
		 * Custom content for the hole. Receives the focused segment, or null when
		 * nothing is focused, and the total. Omit for the rolling default readout.
		 */
		children?: Snippet<[PlacedSegment | null, number]>;
		/** Caption under the total when nothing is focused. */
		totalLabel?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import DigitSwap from '../../motion/digit-swap.svelte';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { useDonutChart } from './context.svelte';

	let { children, totalLabel, class: className }: DonutChartCenterProps = $props();

	const ctx = useDonutChart();

	/*
	 * The value rolls digit by digit (up when it grows, down when it shrinks) in
	 * a stable container, and the caption slides through a clipped line, so
	 * moving between segments reads as one readout updating rather than a
	 * replaced block. Reduced motion: both swap with a short fade.
	 */

	const segment = $derived(ctx.placed.find((item) => item.id === ctx.active) ?? null);
	const value = $derived(segment?.value ?? ctx.total);

	// Roll digits in the direction the value moved. Tracked during derivation
	// so the first frame of a change already rolls the right way.
	let lastValue: number | undefined;
	let lastDir: 'up' | 'down' = 'up';
	const direction = $derived.by(() => {
		const current = value;
		if (lastValue === undefined || current !== lastValue) {
			if (lastValue !== undefined) lastDir = current > lastValue ? 'up' : 'down';
			lastValue = current;
		}
		return lastDir;
	});

	function captionIn(
		_node: Element,
		_params: Record<string, never>
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: ctx.reduce ? 120 : 220,
			easing: easeOut,
			css: (t: number) =>
				ctx.reduce
					? `opacity: ${t}`
					: `transform: translateY(${(1 - t) * 100}%); opacity: ${t}`
		};
	}
	function captionOut(
		_node: Element,
		_params: Record<string, never>
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: ctx.reduce ? 120 : 220,
			easing: easeOut,
			css: (t: number) =>
				ctx.reduce
					? `opacity: ${t}`
					: `transform: translateY(${-(1 - t) * 100}%); opacity: ${t}`
		};
	}
</script>

{#if children}
	<div aria-live="polite" class={cn('relative max-w-[56%]', className)}>
		{@render children(segment, ctx.total)}
	</div>
{:else}
	<div aria-live="polite" class={cn('relative max-w-[56%]', className)}>
		<p class="text-2xl font-medium tracking-tight tabular-nums">
			<DigitSwap value={ctx.formatValue(value)} {direction} />
		</p>
		<div class="relative mt-1 h-4 overflow-hidden">
			{#key segment?.id ?? 'total'}
				<p
					in:captionIn={{}}
					out:captionOut={{}}
					class="flex items-center justify-center gap-1.5 whitespace-nowrap text-xs leading-4 text-muted-foreground"
				>
					{#if segment}
						<span
							aria-hidden="true"
							class="size-2 shrink-0 rounded-full"
							style="background-color: {segment.color}"
						></span>
						<span class="truncate">
							{segment.name} · {(segment.share * 100).toFixed(1)}%
						</span>
					{:else if totalLabel}
						{@render totalLabel()}
					{:else}
						{ctx.t('total')}
					{/if}
				</p>
			{/key}
		</div>
	</div>
{/if}
