<script lang="ts" module>
	import type { BarDatum } from './bar.svelte';

	export type { BarDatum };

	export interface BarChartBarGroupProps {
		/** Category slot position along the band axis, in px. */
		position: number;
		/** `vertical` bars grow upward; otherwise rightward, and the group glides along y. */
		vertical: boolean;
		/** One bar descriptor per series row. */
		bars: readonly BarDatum[];
		/** Whether reduced motion is active (the group jumps instead of gliding). */
		reduce: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import Bar from './bar.svelte';

	let { position, vertical, bars, reduce }: BarChartBarGroupProps = $props();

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

<g
	style={vertical
		? `transform: translateX(${at.current}px)`
		: `transform: translateY(${at.current}px)`}
>
	{#each bars as bar (bar.rowId)}
		<Bar {bar} {vertical} {reduce} />
	{/each}
</g>
