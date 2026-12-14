<script lang="ts" module>
	export interface StatusBarSegmentProps {
		/** Period id (stable identity across status changes). */
		id: string;
		/** Status id, for the color crossfade key and `data-status`. */
		statusId: string;
		/** Status color. */
		color: string;
		/** Whether this period is the inspected one (ring shown). */
		active: boolean;
		/** Entrance stagger delay in seconds, spread across the whole history. */
		delay: number;
		/** Whether the plot has entered the viewport. */
		revealed: boolean;
		/** Whether reduced motion is active (no transform entrance). */
		reduce: boolean;
		/** Classes for the segment bar itself. */
		barClass?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { EASE_OUT_CSS } from '../../../ease-css';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';

	let {
		id,
		statusId,
		color,
		active,
		delay,
		revealed,
		reduce,
		barClass
	}: StatusBarSegmentProps = $props();

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const opacity = new Tween(0, { duration: 240, easing: easeOut });
	const progress = new Spring(untrack(() => (reduce ? 1 : 0)), pressOpts);

	let entered = false;
	let timer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		if (!revealed || entered) return;
		entered = true;
		void opacity.set(1, {
			duration: reduce ? 150 : 240,
			easing: easeOut,
			delay: reduce ? 0 : delay * 1000
		});
		if (reduce) {
			void progress.set(1, { instant: true });
			return;
		}
		timer = setTimeout(() => {
			progress.target = 1;
		}, delay * 1000);
		return () => {
			if (timer) clearTimeout(timer);
		};
	});

	function colorIn(
		_node: Element,
		_params: Record<string, never>
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return { duration: 160, easing: easeOut, css: (t: number) => `opacity: ${t}` };
	}
	function colorOut(
		_node: Element,
		_params: Record<string, never>
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return { duration: 120, easing: easeOut, css: (t: number) => `opacity: ${t}` };
	}
</script>

<span
	data-status-period={id}
	data-status={statusId}
	class={cn('relative block h-8 min-w-0 flex-1 rounded-full', barClass)}
	style="opacity: {opacity.current}; transform: translateY({(1 - progress.current) * 4}px) scaleY({0.9 +
		0.1 * progress.current}); transform-origin: center"
>
	<!-- Stable period keys keep the history still. Only the changed
	     color layer crossfades when a new status arrives. -->
	{#key `${statusId}:${color}`}
		<span
			class="pointer-events-none absolute inset-0 rounded-[inherit]"
			style="background-color: {color}"
			in:colorIn={{}}
			out:colorOut={{}}
		></span>
	{/key}
	<span
		class="pointer-events-none absolute -inset-0.5 rounded-[inherit] ring-1 ring-foreground/60"
		style="opacity: {active ? 1 : 0}; transition: opacity 100ms {EASE_OUT_CSS}"
	></span>
</span>
