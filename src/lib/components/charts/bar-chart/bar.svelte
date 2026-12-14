<script lang="ts" module>
	export interface BarDatum {
		/** Series id (the bar's key inside its category group). */
		rowId: string;
		/** Series color. */
		color: string;
		/** Bar thickness in px. */
		thickness: number;
		/** Rounded-cap radius in px. */
		radius: number;
		/** Whether the bar's far end carries a rounded cap. */
		capped: boolean;
		/** Cross-axis position (the slot offset within the category). */
		cross: number;
		/** Main-axis position of the bar body start (includes the cap inset). */
		bodyMain: number;
		/** Main-axis position of the bar's far end. */
		end: number;
		/** Bar length along the value axis, in px. */
		length: number;
		/** Cap inset along the value axis (equal to `radius` when capped, else 0). */
		inset: number;
		/** Whether the bar is drawn (positive value, series visible). */
		shown: boolean;
		/** Target opacity (dimmed while another series is highlighted). */
		opacity: number;
		/** Intro stagger delay in seconds. */
		delay: number;
	}

	export interface BarChartBarProps {
		/** One bar's geometry and state. */
		bar: BarDatum;
		/** `vertical` bars grow upward from the bottom; otherwise rightward. */
		vertical: boolean;
		/** Whether reduced motion is active (bars jump instead of animating). */
		reduce: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';

	let { bar, vertical, reduce }: BarChartBarProps = $props();

	const opts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	// The body is a unit rect scaled along the value axis, so value changes
	// animate transforms alone and the corners never stretch. The cap is a
	// short rounded rect that only translates.
	const crossSpring = new Spring(untrack(() => bar.cross), opts);
	const bodySpring = new Spring(untrack(() => bar.bodyMain), opts);
	const capSpring = new Spring(untrack(() => bar.end), opts);
	const lengthSpring = new Spring(untrack(() => bar.length), opts);
	const opacityTween = new Tween(untrack(() => (bar.shown ? bar.opacity : 0)), {
		duration: 150,
		easing: easeOut
	});

	let timer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		const current = bar;
		const isReduce = reduce;
		if (timer) clearTimeout(timer);
		const apply = () => {
			if (isReduce) {
				void crossSpring.set(current.cross, { instant: true });
				void bodySpring.set(current.bodyMain, { instant: true });
				void capSpring.set(current.end, { instant: true });
				void lengthSpring.set(current.length, { instant: true });
			} else {
				crossSpring.target = current.cross;
				bodySpring.target = current.bodyMain;
				capSpring.target = current.end;
				lengthSpring.target = current.length;
			}
		};
		if (!isReduce && current.delay > 0) timer = setTimeout(apply, current.delay * 1000);
		else apply();
		return () => {
			if (timer) clearTimeout(timer);
		};
	});
	$effect(() => {
		void opacityTween.set(bar.shown ? bar.opacity : 0, { duration: 150, easing: easeOut });
	});
</script>

<g fill={bar.color}>
	<rect
		x={0}
		y={0}
		width={vertical ? bar.thickness : 1}
		height={vertical ? 1 : bar.thickness}
		style={vertical
			? `transform: translate(${crossSpring.current}px, ${bodySpring.current}px) scaleY(${lengthSpring.current}); transform-origin: 0 0; transform-box: fill-box; opacity: ${opacityTween.current}`
			: `transform: translate(${bodySpring.current}px, ${crossSpring.current}px) scaleX(${lengthSpring.current}); transform-origin: 0 0; transform-box: fill-box; opacity: ${opacityTween.current}`}
	/>
	{#if bar.capped}
		{@const capSize = bar.radius * 2}
		<rect
			x={0}
			y={0}
			width={vertical ? bar.thickness : capSize}
			height={vertical ? capSize : bar.thickness}
			rx={bar.radius}
			style={vertical
				? `transform: translate(${crossSpring.current}px, ${capSpring.current}px); transform-origin: 0 0; transform-box: fill-box; opacity: ${opacityTween.current}`
				: `transform: translate(${capSpring.current - capSize}px, ${crossSpring.current}px); transform-origin: 0 0; transform-box: fill-box; opacity: ${opacityTween.current}`}
		/>
	{/if}
</g>
