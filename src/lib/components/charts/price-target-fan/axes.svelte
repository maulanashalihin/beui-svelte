<script lang="ts" module>
	export interface PriceTargetFanAxesProps {
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';
	import { fmtAxisDate, H, PAD } from './utils';

	let { class: className }: PriceTargetFanAxesProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanAxes');
	const geo = $derived(ctx.geo);

	function stepDecimals(step: number) {
		let decimals = 0;
		while (decimals < 8 && !Number.isInteger(Number((step * 10 ** decimals).toFixed(6)))) decimals++;
		return decimals;
	}
</script>

<g class={cn(className)}>
	{#each ctx.gridVals.out as v (v)}
		<g>
			<line x1={PAD.l} y1={ctx.y(v)} x2={geo.endX} y2={ctx.y(v)} stroke="var(--border)" stroke-dasharray="2 5" />
			<text
				x={PAD.l - 8}
				y={ctx.y(v) + 3}
				text-anchor="end"
				font-size={9}
				fill="var(--muted-foreground)"
				class="font-mono tabular-nums"
			>
				{v.toFixed(stepDecimals(ctx.gridVals.step))}
			</text>
		</g>
	{/each}

	{#if ctx.history.length}
		<text x={geo.hx(0)} y={H - 8} text-anchor="start" font-size={9} fill="var(--muted-foreground)" class="font-mono">
			{ctx.dates.start ?? fmtAxisDate(ctx.history[0].date, ctx.locale)}
		</text>
	{/if}
	{#if ctx.history.length > 2}
		<text
			x={geo.hx(Math.floor(ctx.history.length / 2))}
			y={H - 8}
			text-anchor="middle"
			font-size={9}
			fill="var(--muted-foreground)"
			class="font-mono"
		>
			{ctx.dates.mid ?? fmtAxisDate(ctx.history[Math.floor(ctx.history.length / 2)].date, ctx.locale)}
		</text>
	{/if}
	<text x={geo.nowX} y={H - 8} text-anchor="middle" font-size={9} fill="var(--muted-foreground)" class="font-mono">
		{ctx.t('now')}
	</text>
	<text x={geo.endX} y={H - 8} text-anchor="middle" font-size={9} fill="var(--muted-foreground)" class="font-mono">
		{ctx.dates.horizon ?? ctx.t('horizon')}
	</text>

	<line
		x1={geo.nowX}
		y1={PAD.t}
		x2={geo.nowX}
		y2={H - PAD.b}
		stroke="url(#{ctx.fadeId})"
		stroke-width={1}
		stroke-dasharray="3 3"
	/>
</g>
