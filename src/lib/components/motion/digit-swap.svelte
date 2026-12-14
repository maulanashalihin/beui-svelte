<script lang="ts" module>
	import type { DigitSwapDirection } from './digit-swap-glyph.svelte';

	export type { DigitSwapDirection };

	export interface DigitSwapProps {
		/** Numeric or masked value rendered in fixed character slots. */
		value: string | number;
		/** Replays every glyph when the value itself contains unchanged characters. */
		animationKey?: string | number;
		/** Direction the next glyph enters from. Default: "up" */
		direction?: DigitSwapDirection;
		/** Per-glyph transition duration in seconds. Default: 0.18 */
		duration?: number;
		/** Delay in seconds between neighboring glyphs. Default: 0.006 */
		stagger?: number;
		/** Number of final characters that receive `suffixClassName`. */
		suffixLength?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto every animated character. */
		glyphClass?: string;
		/** Classes added to the last `suffixLength` characters. */
		suffixClass?: string;
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import DigitSwapGlyph from './digit-swap-glyph.svelte';

	let {
		value,
		animationKey,
		direction = 'up',
		duration = 0.18,
		stagger = 0.006,
		suffixLength = 0,
		class: className,
		glyphClass,
		suffixClass
	}: DigitSwapProps = $props();

	const reduceMotion = useReducedMotion();
	const text = $derived(String(value));
	const suffixStart = $derived(Math.max(0, text.length - Math.max(0, suffixLength)));
</script>

<!--
	Fixed-slot digits and mask glyphs that roll when their value changes.
	Each slot holds an invisible in-flow copy of its character, so the slot
	has a real text baseline and punctuation keeps its natural width. Digits
	use a fixed 1ch slot so rolls never jitter. Slots clip with `clip-path`,
	which, unlike `overflow: hidden`, leaves the baseline alone.
-->
<span
	data-slot="digit-swap"
	data-direction={direction}
	class={cn('inline-flex items-baseline whitespace-nowrap', className)}
>
	<span class="sr-only">{text}</span>
	<span aria-hidden="true" class="inline-flex items-baseline">
		{#each [...text] as character, position (position)}
			{#if character === ' '}
				<span class="inline-block w-[0.7ch]"></span>
			{:else}
				{@const glyphKey = animationKey === undefined
					? `glyph-${position}-${character}`
					: `glyph-${position}-${character}-${animationKey}`}
				<span
					data-slot="digit-swap-glyph"
					class={cn(
						'relative inline-block h-[1.1em] shrink-0 leading-[1.1em] [clip-path:inset(0)]',
						/\d/.test(character) && 'w-[1ch] text-center'
					)}
				>
					<DigitSwapGlyph
						{character}
						{glyphKey}
						{direction}
						{duration}
						delay={position * stagger}
						reduceMotion={reduceMotion.current}
						class={cn(glyphClass, position >= suffixStart ? suffixClass : undefined)}
					/>
				</span>
			{/if}
		{/each}
	</span>
</span>
