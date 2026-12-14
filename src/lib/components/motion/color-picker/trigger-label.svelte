<script lang="ts" module>
	export interface ColorPickerTriggerLabelProps {
		/** Current hex color. */
		hex: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import { easeOut } from '../../../easing';
	import { SPRING_LAYOUT } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';

	let { hex }: ColorPickerTriggerLabelProps = $props();

	const reduceHook = useReducedMotion();

	// The hex beside the chip. Its width springs to the text instead of
	// snapping, so the trigger never jumps when the hex gains or drops its
	// alpha pair. Width is a layout property, but this is one small inline box
	// with nothing laid out after it inside the button, and a transform cannot
	// resize the border.
	let textEl = $state<HTMLSpanElement | null>(null);
	let textWidth = $state<number | null>(null);

	$effect(() => {
		const text = textEl;
		if (!text) return;
		textWidth = text.offsetWidth;
		const observer = new ResizeObserver(() => {
			textWidth = text.offsetWidth;
		});
		observer.observe(text);
		return () => observer.disconnect();
	});

	const widthSpring = new Spring(untrack(() => textWidth ?? 0), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		if (reduceHook.current) {
			void widthSpring.set(textWidth ?? 0, { instant: true });
		} else if (textWidth !== null) {
			widthSpring.target = textWidth;
		}
	});

	const alphaSuffix = $derived(hex.slice(7));
</script>

<span
	class="relative inline-flex overflow-hidden"
	style="width: {textWidth === null ? 'auto' : `${widthSpring.current}px`};"
>
	<span
		bind:this={textEl}
		class="relative inline-flex shrink-0 whitespace-nowrap font-mono uppercase tabular-nums"
	>
		{hex.slice(0, 7)}{#if alphaSuffix}<span
				class="text-muted-foreground"
				in:fade={{ duration: reduceHook.current ? 0 : 180, easing: easeOut }}
				out:fade={{ duration: reduceHook.current ? 0 : 120, easing: easeOut }}>{alphaSuffix}</span
			>{/if}
	</span>
</span>
