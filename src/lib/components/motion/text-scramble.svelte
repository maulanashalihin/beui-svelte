<script lang="ts" module>
	export interface TextScrambleProps {
		/** Final text revealed by the scramble animation. */
		text: string;
		/** Maximum animation duration in milliseconds. */
		duration?: number;
		/** Characters sampled while unresolved positions are scrambling. */
		glyphs?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Inline styles for the root element. */
		style?: string;
	}

	const DEFAULT_GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@$?/';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { text, duration, glyphs = DEFAULT_GLYPHS, class: className, style }: TextScrambleProps = $props();

	const reduce = useReducedMotion();
	let display = $state(untrack(() => text));
	let mounted = false;

	$effect(() => {
		const currentText = text;
		const currentGlyphs = glyphs;
		const currentDuration = duration;
		const isReduced = reduce.current;

		if (!mounted) {
			mounted = true;
			display = currentText;
			return;
		}

		if (isReduced || !currentGlyphs) {
			display = currentText;
			return;
		}

		const characters = currentText.split('');
		const startedAt = performance.now();
		const animationDuration =
			currentDuration ?? Math.min(760, Math.max(420, characters.length * 32));
		let frame = 0;
		let lastUpdate = 0;
		let stopped = false;

		const animate = (now: number) => {
			if (stopped) return;
			if (now - lastUpdate >= 40) {
				lastUpdate = now;
				const progress = Math.min((now - startedAt) / animationDuration, 1);
				const settled = Math.floor(progress * characters.length);
				display = characters
					.map((character, index) => {
						if (index < settled || character === ' ') return character;
						return currentGlyphs[Math.floor(Math.random() * currentGlyphs.length)];
					})
					.join('');
			}

			if (now - startedAt < animationDuration) {
				frame = requestAnimationFrame(animate);
			} else {
				display = currentText;
			}
		};

		frame = requestAnimationFrame(animate);
		return () => {
			stopped = true;
			cancelAnimationFrame(frame);
		};
	});
</script>

<!-- Character scramble that resolves to `text` and respects reduced motion. -->
<span class={cn('inline-block whitespace-pre', className)} {style}>
	<span class="sr-only">{text}</span>
	<span aria-hidden="true">{reduce.current ? text : display}</span>
</span>
