<script lang="ts" module>
	export interface XYTickLabelsProps {
		/** Tick values to label. */
		ticks: readonly number[];
		/** Value to pixel position along the axis. */
		position: (value: number) => number;
		/** `y` stacks labels in a left gutter; `x` lines them up under the plot. */
		axis: 'x' | 'y';
		/** Formats tick values for display. */
		format: (value: number) => string;
		/** Whether reduced motion is active (labels jump instead of gliding). */
		reduce: boolean;
		/** Gutter width for `y`, or the top edge of the label row for `x`, in px. */
		offset: number;
	}
</script>

<script lang="ts">
	import TickLabel from './tick-label.svelte';

	let { ticks, position, axis, format, reduce, offset }: XYTickLabelsProps = $props();

	// Labels present at first render appear without the fade; later ones fade in.
	let seen = $state(false);
	$effect(() => {
		seen = true;
	});
</script>

{#each ticks as tick (tick)}
	<TickLabel
		{axis}
		position={position(tick)}
		text={format(tick)}
		{offset}
		{reduce}
		animateIn={seen}
	/>
{/each}
