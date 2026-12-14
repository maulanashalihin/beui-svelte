<script lang="ts" module>
	export interface DonutSegmentPathProps {
		/** Centerline arc path in the 200 × 200 viewBox. */
		d: string;
		/** Segment color. */
		color: string;
		/** Ring thickness in viewBox units. */
		thickness: number;
		/** Whether this segment is the focused one (pops outward). */
		focused: boolean;
		/** Whether another segment is focused (this one fades back). */
		dimmed: boolean;
		/** Whether the ring has swept in (segments are visible). */
		shown: boolean;
		/** Whether the first sweep finished (stagger applies only until then). */
		entered: boolean;
		/** Segment index, for the entrance stagger. */
		index: number;
		/** Whether reduced motion is active (emphasis changes without easing). */
		reduce: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';

	let { d, color, thickness, focused, dimmed, shown, entered, index, reduce }: DonutSegmentPathProps =
		$props();

	// Scale around the ring's centre rather than each arc's own box.
	const RING_ORIGIN = 'transform-box: view-box; transform-origin: 100px 100px;';

	const scale = new Spring(untrack(() => (focused ? 1.05 : 1)), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const opacity = new Tween(untrack(() => (reduce ? 1 : 0)), { duration: 400, easing: easeOut });

	$effect(() => {
		const target = focused ? 1.05 : 1;
		if (reduce) void scale.set(target, { instant: true });
		else scale.target = target;
	});
	$effect(() => {
		const target = shown ? (dimmed ? 0.3 : 1) : 0;
		void opacity.set(target, {
			duration: reduce ? 0 : 400,
			easing: easeOut,
			delay: reduce || entered ? 0 : 150 + index * 60
		});
	});
</script>

<path
	{d}
	fill="none"
	stroke={color}
	stroke-width={thickness}
	stroke-linecap="round"
	pointer-events="none"
	aria-hidden="true"
	style="{RING_ORIGIN} transform: scale({scale.current}); opacity: {opacity.current}"
/>
