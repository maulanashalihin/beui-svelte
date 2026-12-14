<script lang="ts" module>
	export interface XYGridLineProps {
		/** Tick value this line is keyed by. */
		tick: number;
		/** `y` draws a horizontal line at `position`; `x` a vertical one. */
		axis: 'x' | 'y';
		/** Current pixel position of the tick along the axis. */
		position: number;
		/** Start of the line span, in px. */
		from: number;
		/** End of the line span, in px. */
		to: number;
		/** Whether reduced motion is active (the line jumps instead of gliding). */
		reduce: boolean;
		/** Fade in on mount. False for the ticks present at first render. */
		animateIn: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';

	let { tick, axis, position, from, to, reduce, animateIn }: XYGridLineProps = $props();

	const at = new Spring(untrack(() => position), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		const next = position;
		if (reduce) void at.set(next, { instant: true });
		else at.target = next;
	});

	function fade(
		_node: Element,
		params: { duration: number; instant: boolean }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: params.instant ? 0 : params.duration,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}`
		};
	}
</script>

<line
	x1={axis === 'y' ? from : 0}
	x2={axis === 'y' ? to : 0}
	y1={axis === 'y' ? 0 : from}
	y2={axis === 'y' ? 0 : to}
	stroke="currentColor"
	stroke-opacity={tick === 0 ? 0.3 : 0.12}
	class="text-muted-foreground"
	style={axis === 'y'
		? `transform: translateY(${at.current}px)`
		: `transform: translateX(${at.current}px)`}
	in:fade={{ duration: 160, instant: !animateIn }}
	out:fade={{ duration: 100, instant: false }}
/>
