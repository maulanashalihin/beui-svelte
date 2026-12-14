<script lang="ts" module>
	import type { BumpRow } from './context.svelte';
	import type { BumpPosition } from './use-geometry.svelte';

	export interface BumpChartSeriesPathProps {
		/** The series row to draw. */
		row: BumpRow;
		/** Animated positions per period (null where the series has no rank). */
		positions: (BumpPosition | null)[];
		/** Series order, for the entrance stagger. */
		index: number;
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { getBumpChart } from './context.svelte';
	import { bumpPath, PLOT } from './model';

	let { row, positions, index, class: className }: BumpChartSeriesPathProps = $props();

	const ctx = getBumpChart('BumpChartSeriesPath');
	const clipId = untrack(() => `beui-bump-clip-${Math.random().toString(36).slice(2, 10)}`);

	const points = $derived(
		positions.map((point) => (point ? { x: point.x.current, y: point.y.current } : null))
	);
	const path = $derived(
		bumpPath(
			points.map((point) => point?.y ?? null),
			(i) => points[i]?.x ?? 0,
			(value) => value
		)
	);
	const last = $derived(positions.at(-1));
	const lastX = $derived(last?.x.current ?? 0);
	const lastY = $derived(last?.y.current ?? 0);
	const dimmed = $derived(ctx.highlighted !== null && ctx.highlighted !== row.id);

	const reveal = new Tween(untrack(() => (ctx.reduce ? 1 : 0)), { easing: easeOut });
	$effect(() => {
		if (!ctx.reduce) {
			void reveal.set(1, {
				duration: 280,
				delay: Math.min(index, 4) * 25,
				easing: easeOut
			});
		}
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<g
	class={cn(className)}
	opacity={dimmed ? 0.22 : 1}
	style="transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);"
	onpointerenter={() => {
		if (ctx.canHover) ctx.setHovered(row.id);
	}}
	onpointerleave={() => ctx.setHovered(null)}
>
	<defs>
		<clipPath id={clipId}>
			<rect x="0" y="0" width={PLOT.width * reveal.current} height={ctx.height} />
		</clipPath>
	</defs>
	<g clip-path="url(#{clipId})">
		{#if path}
			<path d={path} stroke={row.color} stroke-width="2" fill="none" />
			<path
				d={path}
				stroke={row.color}
				stroke-width="5"
				fill="none"
				opacity={ctx.highlighted === row.id ? 0.16 : 0}
				style="transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);"
			/>
			<path d={path} stroke="transparent" stroke-width="16" fill="none" />
		{/if}
	</g>
	{#if last}
		<g transform="translate({lastX} {lastY})">
			<text x="18" dominant-baseline="central" fill={row.color} class="text-[11px] font-medium">
				{row.name.length > 12 ? `${row.name.slice(0, 11)}…` : row.name}
				<title>{row.name}</title>
			</text>
		</g>
	{/if}
</g>
