<script lang="ts" module>
	export interface XYGridLinesProps {
		/** Tick values to draw lines for. */
		ticks: readonly number[];
		/** Value to pixel position along the axis. */
		position: (value: number) => number;
		/** `y` draws horizontal lines at y positions; `x` vertical lines at x positions. */
		axis: 'x' | 'y';
		/** Start of every line span, in px. */
		from: number;
		/** End of every line span, in px. */
		to: number;
		/** Whether reduced motion is active (lines jump instead of gliding). */
		reduce: boolean;
	}
</script>

<script lang="ts">
	import GridLine from './grid-line.svelte';

	let { ticks, position, axis, from, to, reduce }: XYGridLinesProps = $props();

	// Ticks present at first render appear without the fade (AnimatePresence
	// `initial={false}` in the React original); later ticks fade in.
	let seen = $state(false);
	$effect(() => {
		seen = true;
	});
</script>

<!--
	Value gridlines keyed by tick value: a tick that survives a rescale glides to
	its new position, new ticks fade in where they belong, old ones fade out.
-->
{#each ticks as tick (tick)}
	<GridLine {tick} {axis} position={position(tick)} {from} {to} {reduce} animateIn={seen} />
{/each}
