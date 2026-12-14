<script lang="ts" module>
	export interface XYTickLabelProps {
		/** `y` stacks labels in a left gutter; `x` lines them up under the plot. */
		axis: 'x' | 'y';
		/** Current pixel position of the tick along the axis. */
		position: number;
		/** Formatted tick text. */
		text: string;
		/** Gutter width for `y`, or the top edge of the label row for `x`, in px. */
		offset: number;
		/** Whether reduced motion is active (the label jumps instead of gliding). */
		reduce: boolean;
		/** Fade in on mount. False for the labels present at first render. */
		animateIn: boolean;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';

	let { axis, position, text, offset, reduce, animateIn }: XYTickLabelProps = $props();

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

<span
	aria-hidden="true"
	class="pointer-events-none absolute top-0 left-0 font-mono text-[11px] whitespace-nowrap text-muted-foreground tabular-nums"
	style="{axis === 'y' ? `width: ${offset - 8}px; ` : `top: ${offset}px; `}{axis === 'y'
		? `transform: translateY(${at.current}px)`
		: `transform: translateX(${at.current}px)`}"
	in:fade={{ duration: 160, instant: !animateIn }}
	out:fade={{ duration: 100, instant: false }}
>
	<span class={axis === 'y' ? 'block -translate-y-1/2 text-right' : 'block -translate-x-1/2'}>
		{text}
	</span>
</span>
