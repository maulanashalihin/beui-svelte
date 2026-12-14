<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface PriceTargetFanSvgProps {
		children?: Snippet;
		/** Classes merged onto the svg. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import PriceTargetFanAxes from './axes.svelte';
	import { getPriceTargetFan } from './context.svelte';
	import PriceTargetFanCursor from './cursor.svelte';
	import PriceTargetFanHistory from './history.svelte';
	import PriceTargetFanNow from './now.svelte';
	import PriceTargetFanTargets from './targets.svelte';
	import { H, PAD, W } from './utils';

	let { children, class: className }: PriceTargetFanSvgProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanSvg');
	const geo = $derived(ctx.geo);

	const clipW = new Tween(untrack(() => (ctx.reduce ? W - geo.nowX : 0)), { easing: easeOut });
	$effect(() => {
		if (!ctx.reduce) {
			void clipW.set(W - ctx.geo.nowX, { duration: 800, delay: 850, easing: easeOut });
		}
	});
</script>

<svg
	bind:this={ctx.svgEl}
	viewBox="0 0 {W} {H}"
	class={cn('block h-auto w-full cursor-crosshair [&_*]:cursor-crosshair', className)}
	role="group"
	aria-label={ctx.t('chart', { label: ctx.label, mean: ctx.fmt(ctx.mean.price), current: ctx.fmt(ctx.current) })}
	onpointermove={ctx.onMove}
	onpointerleave={(event) => {
		if (event.pointerType !== 'touch') ctx.setActive(null);
	}}
>
	<defs>
		<linearGradient id={ctx.fadeId} gradientUnits="userSpaceOnUse" x1={0} y1={PAD.t} x2={0} y2={H - PAD.b}>
			<stop offset="0" stop-color="var(--border-strong)" stop-opacity={0} />
			<stop offset="0.45" stop-color="var(--border-strong)" stop-opacity={1} />
			<stop offset="1" stop-color="var(--border-strong)" stop-opacity={1} />
		</linearGradient>
		<clipPath id={ctx.clipId}>
			<rect x={geo.nowX} y={0} width={clipW.current} height={H} />
		</clipPath>
	</defs>

	{#if children}
		{@render children()}
	{:else}
		<PriceTargetFanAxes />
		<PriceTargetFanHistory />
		<PriceTargetFanTargets />
		<PriceTargetFanNow />
		<PriceTargetFanCursor />
	{/if}
</svg>
