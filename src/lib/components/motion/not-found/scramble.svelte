<script lang="ts" module>
	export interface ScrambleProps {
		/** Text scrambled on mount before settling on the real string. */
		text: string;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@$?/\\';
	const SCRAMBLE_MS = 700;
	const TICK_MS = 45;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let { text, class: className }: ScrambleProps = $props();

	const reduce = useReducedMotion();
	let display = $state(untrack(() => text));

	// SSR and the first paint show the real text, so the scramble is a pure
	// client-side enhancement and reduced-motion users see it immediately.
	$effect(() => {
		if (reduce.current) {
			display = text;
			return;
		}
		const chars = text.split('');
		const start = performance.now();
		let raf = 0;
		let last = 0;

		const loop = (now: number) => {
			if (now - last >= TICK_MS) {
				last = now;
				const progress = Math.min((now - start) / SCRAMBLE_MS, 1);
				const settled = Math.floor(progress * chars.length);
				display = chars
					.map((ch, i) =>
						i < settled || ch === ' '
							? ch
							: GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
					)
					.join('');
			}
			if (now - start < SCRAMBLE_MS) {
				raf = requestAnimationFrame(loop);
			} else {
				display = text;
			}
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});
</script>

<span class={cn('tabular-nums', className)}>{display}</span>
