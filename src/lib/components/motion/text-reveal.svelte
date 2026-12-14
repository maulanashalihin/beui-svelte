<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type TextRevealSplit = 'word' | 'char';

	export interface TextRevealProps {
		/** Text to reveal. Pass an array to put each string on its own line. */
		text: string | string[];
		/** Element to render as the root. Default: "span" */
		as?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Animate word by word or character by character. Default: "word" */
		split?: TextRevealSplit;
		/** Delay between each word or character, in seconds. Default: 0.09 */
		stagger?: number;
		/** Delay before the first word or character, in seconds. Default: 0 */
		delay?: number;
		/** Starting blur of each unit, in pixels. Default: 12 */
		blur?: number;
		/** How far below each unit starts, as a percentage string or pixels. Default: "40%" */
		yOffset?: string | number;
		/** Overrides the rise spring. Default: { stiffness: 140, damping: 26, mass: 1.2 } */
		spring?: { stiffness?: number; damping?: number; mass?: number };
		/** With `whileInView`, plays only the first time the text scrolls in. Default: true */
		once?: boolean;
		/** Waits until the text scrolls into view before playing. Default: false */
		whileInView?: boolean;
		children?: Snippet;
	}

	type WordGroup = { text: string; trailing: string };

	/**
	 * One tokenizer for both modes: a line becomes the words it is made of,
	 * each carrying the whitespace that follows it. Runs of whitespace and
	 * tabs survive as their own group rather than collapsing.
	 */
	function toWordGroups(line: string): WordGroup[] {
		const chunks = line.match(/\S+\s*|\s+/g) ?? [];
		return chunks.map((chunk) => {
			const text = chunk.replace(/\s+$/, '');
			return { text, trailing: chunk.slice(text.length) };
		});
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		text,
		as = 'span',
		class: className,
		split = 'word',
		stagger = 0.09,
		delay = 0,
		blur = 12,
		yOffset = '40%',
		spring,
		once = true,
		whileInView = false,
		children
	}: TextRevealProps = $props();

	const reduce = useReducedMotion();
	let rootEl = $state<HTMLElement | null>(null);
	const inView = useInView(() => rootEl, untrack(() => ({ once, amount: 0.4 })));
	const shouldAnimate = $derived(whileInView ? inView.current : true);

	// Slower and heavier than the UI springs on purpose: a headline reveal
	// should drift in over a beat, not snap like a control.
	const s = untrack(() => ({ stiffness: 140, damping: 26, mass: 1.2, ...spring }));
	const springOpts = {
		stiffness: s.stiffness / s.mass,
		damping: s.damping / s.mass
	};

	type Unit = { text: string; at: number; p: Spring<number> };
	type Line = { key: string; groups: { word: number; units: Unit[] }[] };

	const lines = $derived.by(() => {
		const arr = Array.isArray(text) ? text : [text];
		let unitIndex = 0;
		return arr.map((line, li): Line => {
			const groups = toWordGroups(line).map((group, wi) => {
				const whole = group.text + group.trailing;
				const texts = split !== 'char' ? [whole] : Array.from(whole);
				const units = texts.map((unitText) => {
					const unit: Unit = {
						text: unitText,
						at: delay + unitIndex * stagger,
						p: new Spring(0, springOpts)
					};
					unitIndex++;
					return unit;
				});
				return { word: wi, units };
			});
			return { key: `${line}-${li}`, groups };
		});
	});

	$effect(() => {
		if (!shouldAnimate) return;
		const timers: ReturnType<typeof setTimeout>[] = [];
		for (const line of lines) {
			for (const group of line.groups) for (const unit of group.units) {
				if (reduce.current) {
					unit.p.target = 1;
				} else {
					timers.push(setTimeout(() => (unit.p.target = 1), unit.at * 1000));
				}
			}
		}
		return () => timers.forEach(clearTimeout);
	});

	function unitStyle(unit: Unit): string {
		const p = unit.p.current;
		if (reduce.current) return `opacity: ${p};`;
		const y =
			typeof yOffset === 'number'
				? `${(1 - p) * yOffset}px`
				: `${(1 - p) * parseFloat(yOffset)}%`;
		return `opacity: ${p}; transform: translateY(${y}); filter: blur(${(1 - p) * blur}px);`;
	}
</script>

<svelte:element this={as} bind:this={rootEl} class={cn('block', className)}>
	{#each lines as line (line.key)}
		<span class="block">
			{#each line.groups as group (group.word)}
				<!-- Each word (plus its trailing space) is its own inline-block so
					a long line wraps between words instead of mid-word.
					`whitespace-pre` keeps the trailing space from collapsing. -->
				<span class="inline-block whitespace-pre">
					{#each group.units as unit, i (i)}
						<span
							class="inline-block whitespace-pre will-change-transform"
							style={unitStyle(unit)}>{unit.text}</span
						>
					{/each}
				</span>
			{/each}
		</span>
	{/each}
	{@render children?.()}
</svelte:element>
