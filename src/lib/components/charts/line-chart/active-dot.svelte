<script lang="ts" module>
	export interface LineChartActiveDotProps {
		/** Pixel x of the inspected sample. */
		x: number;
		/** Pixel y of the inspected sample. */
		y: number;
		/** Series color. */
		color: string;
		/** Jump straight to the target instead of gliding (reduced motion or touch). */
		instant: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';

	let { x, y, color, instant }: LineChartActiveDotProps = $props();

	const opts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const posX = new Spring(untrack(() => x), opts);
	const posY = new Spring(untrack(() => y), opts);
	const scale = new Spring(untrack(() => 0.5), opts);
	const opacity = new Tween(0, { duration: 120, easing: easeOut });

	$effect(() => {
		const tx = x;
		const ty = y;
		if (instant) {
			void posX.set(tx, { instant: true });
			void posY.set(ty, { instant: true });
		} else {
			posX.target = tx;
			posY.target = ty;
		}
	});
	$effect(() => {
		if (instant) {
			void scale.set(1, { instant: true });
			void opacity.set(1, { duration: 0 });
		} else {
			scale.target = 1;
			void opacity.set(1, { duration: 120, easing: easeOut });
		}
	});
</script>

<g
	style="transform: translate({posX.current}px, {posY.current}px) scale({scale.current}); opacity: {opacity.current}"
>
	<circle r={10} fill={color} opacity={0.18} />
	<circle r={4} fill={color} stroke="var(--background)" stroke-width={2} />
</g>
