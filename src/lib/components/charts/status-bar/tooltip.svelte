<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StatusBarDatum, StatusBarStatus } from './context.svelte';

	export type { StatusBarDatum, StatusBarStatus };

	export interface StatusBarTooltipData {
		/** The inspected period. */
		datum: StatusBarDatum;
		/** Its status definition. */
		status: StatusBarStatus;
		/** Index of the inspected period. */
		index: number;
	}

	export interface StatusBarTooltipProps {
		/**
		 * Custom panel content. Receives the inspected period; omit for the
		 * default label/status/description readout.
		 */
		children?: Snippet<[StatusBarTooltipData]>;
		/** Classes merged onto the tooltip panel. */
		class?: string;
		/** Preferred side for the tooltip. Default: "top" */
		side?: 'top' | 'right' | 'bottom' | 'left';
	}
</script>

<script lang="ts">
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import TooltipContent from '../../motion/tooltip/tooltip-content.svelte';
	import { cn } from '../../../utils';
	import TooltipAnchor from '../tooltip-anchor.svelte';
	import { useStatusBar } from './context.svelte';

	let { children, class: className, side = 'top' }: StatusBarTooltipProps = $props();

	const ctx = useStatusBar();

	const anchorPoint = $derived({
		x: (Math.max(ctx.activeIndex, 0) + 0.5) / Math.max(ctx.rows.length, 1),
		y: 0.1
	});
</script>

<Tooltip
	id={ctx.tooltipId}
	{anchorPoint}
	open={ctx.tooltipOpen && ctx.active !== null}
	onOpenChange={ctx.setTooltipOpen}
>
	<TooltipAnchor el={ctx.plotEl} />
	<TooltipContent {side} {anchorPoint} class={cn('max-w-64', className)}>
		{#if ctx.active}
			{@const active = ctx.active}
			{#if children}
				{@render children({ datum: active.datum, status: active.status, index: ctx.activeIndex })}
			{:else}
				<span class="flex flex-col gap-1">
					<span class="text-muted-foreground">{active.datum.label}</span>
					<span class="flex items-center gap-2 font-medium">
						<span
							aria-hidden="true"
							class="size-1.5 shrink-0 rounded-full"
							style="background-color: {active.status.color}"
						></span>
						{active.status.label}
					</span>
					{#if active.datum.description}
						<span class="text-muted-foreground">{active.datum.description}</span>
					{/if}
				</span>
			{/if}
		{/if}
	</TooltipContent>
</Tooltip>
