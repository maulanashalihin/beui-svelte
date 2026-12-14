<script lang="ts" module>
	export interface ChromaticTextRevealProps {
		/** Sentence fragment that remains fixed while the final word changes. */
		prefix: string;
		/** Words revealed one after another after the fixed prefix. */
		words: string[];
		/** Colors used along the moving chromatic edge. */
		colors?: string[];
		/** Final text color after the sweep passes. */
		foregroundColor?: string;
		/** Sweep duration in seconds. */
		duration?: number;
		/** Delay before the first sweep, in seconds. */
		delay?: number;
		/** Rest after a word finishes revealing, in seconds. */
		pauseDuration?: number;
		/** Returns to the first word after the final word. */
		loop?: boolean;
		/** Starts when the text enters the viewport. */
		startOnView?: boolean;
		/** Only starts on the first viewport entry. */
		once?: boolean;
		/** IntersectionObserver root margin used by the viewport trigger. */
		inViewMargin?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const CHROMATIC_PALETTE = ['#60a5fa', '#22d3ee', '#f472b6', '#fb7185', '#fbbf24'];
	const TRAIL_HALF_WIDTH = 14;
	const REVEAL_START = `-${TRAIL_HALF_WIDTH}%`;
	const REVEAL_FINISH = `${100 + TRAIL_HALF_WIDTH}%`;

	function composeChromaticGradient(colors: string[], foregroundColor: string) {
		const palette = colors.length > 0 ? colors : CHROMATIC_PALETTE;
		const colorStops = palette.map((color, index) => {
			const offset =
				palette.length === 1
					? 0
					: -TRAIL_HALF_WIDTH + (index / (palette.length - 1)) * TRAIL_HALF_WIDTH * 2;
			const operator = offset < 0 ? '-' : '+';
			const distance = Number(Math.abs(offset).toFixed(2));
			return `${color} calc(var(--chromatic-sweep) ${operator} ${distance}%)`;
		});
		return `linear-gradient(90deg, ${foregroundColor} 0%, ${foregroundColor} calc(var(--chromatic-sweep) - ${TRAIL_HALF_WIDTH}%), ${colorStops.join(', ')}, transparent calc(var(--chromatic-sweep) + ${TRAIL_HALF_WIDTH}%), transparent 100%)`;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { EASE_IN_OUT_CSS, EASE_OUT_CSS } from '../../ease-css';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		prefix,
		words,
		colors = CHROMATIC_PALETTE,
		foregroundColor = 'var(--foreground)',
		duration = 1.2,
		delay = 0,
		pauseDuration = 0.8,
		loop = true,
		startOnView = true,
		once = true,
		inViewMargin,
		class: className
	}: ChromaticTextRevealProps = $props();

	const reduce = useReducedMotion();
	let rootEl = $state<HTMLElement | null>(null);
	const inView = useInView(() => rootEl, untrack(() => ({ once, amount: 0.4, margin: inViewMargin })));
	const shouldReveal = $derived(!startOnView || inView.current || reduce.current);

	let wordIndex = $state(0);
	const hasWords = $derived(words.length > 0);
	const activeIndex = $derived(hasWords ? wordIndex % words.length : 0);
	const activeWord = $derived(words[activeIndex] ?? '');
	const sizingWords = $derived(Array.from(new Set(words)));
	const backgroundImage = $derived(composeChromaticGradient(colors, foregroundColor));

	function scheduleNextWord() {
		const isLastWord = activeIndex === words.length - 1;
		if (reduce.current || !shouldReveal || words.length < 2 || (isLastWord && !loop)) return;
		setTimeout(() => {
			wordIndex = (wordIndex + 1) % words.length;
		}, pauseDuration * 1000);
	}

	function handleAnimationEnd(event: AnimationEvent) {
		if (event.animationName === 'beui-chromatic-sweep') scheduleNextWord();
	}
</script>

<span bind:this={rootEl} class={cn('inline-flex items-baseline', className)}>
	<span class="whitespace-nowrap">{prefix}{hasWords ? '\u00A0' : null}</span>
	{#if hasWords}
		<span class="relative inline-grid">
			{#each sizingWords as word (word)}
				<span aria-hidden="true" class="invisible col-start-1 row-start-1 whitespace-nowrap">
					{word}
				</span>
			{/each}
			<!-- Moving a clipped text gradient defines this effect. Paint
				containment bounds that deliberate repaint to the active word.
				The sweep custom property is registered via @property below so
				the keyframe animation can interpolate it. -->
			{#key `${activeWord}-${activeIndex}`}
				<span
					aria-hidden="true"
					onanimationend={handleAnimationEnd}
					class="chromatic-word absolute top-0 left-0 whitespace-nowrap bg-clip-text text-transparent [background-image:var(--chromatic-gradient)] [contain:paint]"
					style="--chromatic-sweep: {reduce.current || shouldReveal
						? REVEAL_FINISH
						: REVEAL_START}; --chromatic-gradient: {backgroundImage}; background-size: 100% 100%; background-repeat: no-repeat; {reduce.current || !shouldReveal
						? ''
						: `animation: beui-chromatic-sweep ${duration}s ${EASE_IN_OUT_CSS} ${delay}s both, beui-chromatic-in 0.36s ${EASE_OUT_CSS} both;`}"
				>
					{activeWord}
				</span>
			{/key}
			<span class="sr-only">{activeWord}</span>
		</span>
	{/if}
</span>

<style>
	@property --chromatic-sweep {
		syntax: '<percentage>';
		inherits: false;
		initial-value: -14%;
	}
	@keyframes beui-chromatic-sweep {
		from {
			--chromatic-sweep: -14%;
		}
		to {
			--chromatic-sweep: 114%;
		}
	}
	@keyframes beui-chromatic-in {
		from {
			opacity: 0.56;
			filter: blur(6px);
			transform: translateY(5px);
		}
		to {
			opacity: 1;
			filter: blur(0px);
			transform: translateY(0px);
		}
	}
</style>
