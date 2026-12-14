<script lang="ts" module>
	export interface MarqueeLabelProps {
		/** While true, the label's overflow scrolls into view. */
		active: boolean;
		/** The row label text, as a string or snippet. */
		children?: string | import('svelte').Snippet;
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';

	let { active, children }: MarqueeLabelProps = $props();

	const reduce = useReducedMotion();

	let viewportEl = $state<HTMLSpanElement | null>(null);
	let labelEl = $state<HTMLSpanElement | null>(null);
	let trackEl = $state<HTMLSpanElement | null>(null);
	let distance = $state(0);

	const running = $derived(active && distance > 0 && !reduce.current);

	$effect(() => {
		const viewport = viewportEl;
		const label = labelEl;
		if (!viewport || !label) return;
		const measure = () =>
			(distance =
				label.scrollWidth > viewport.clientWidth ? label.scrollWidth + 24 : 0);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(viewport);
		observer.observe(label);
		return () => observer.disconnect();
	});

	// Scroll the overflow into view, hold, then jump back (React repeatDelay).
	$effect(() => {
		const track = trackEl;
		if (!track || !running || typeof track.animate !== 'function') return;
		const seconds = Math.max(2.4, distance / 34);
		const hold = 2;
		const anim = track.animate(
			[
				{ transform: 'translateX(0px)' },
				{
					transform: `translateX(${-distance}px)`,
					offset: seconds / (seconds + hold)
				},
				{ transform: `translateX(${-distance}px)` }
			],
			{ duration: (seconds + hold) * 1000, iterations: Infinity, easing: 'linear' }
		);
		return () => anim.cancel();
	});
</script>

<!-- A row label that scrolls its overflow into view while the row is active. -->
<span bind:this={viewportEl} class="block min-w-0 flex-1 overflow-hidden">
	<span
		bind:this={trackEl}
		class="flex w-max items-center gap-6 whitespace-nowrap transition-transform duration-150"
	>
		<span bind:this={labelEl}>{#if typeof children === 'string'}{children}{:else}{@render children?.()}{/if}</span>
		{#if running}
			<span aria-hidden="true">{#if typeof children === 'string'}{children}{:else}{@render children?.()}{/if}</span>
		{/if}
	</span>
</span>
