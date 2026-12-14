<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { LoadingStatesMessages } from './messages';

	export type ReasoningTextVariant = 'cascade' | 'swap' | 'scramble';

	export interface ReasoningTextProps {
		/** Phrases cycled through while the agent works. */
		phrases?: string[];
		/** Animation used when the active phrase changes. Default: "cascade" */
		variant?: ReasoningTextVariant;
		/** Milliseconds each phrase remains visible. Default: 1800 */
		interval?: number;
		/** Seconds taken for one shimmer pass. Default: 2.2 */
		shimmerDuration?: number;
		/** Optional leading visual. Defaults to a terminal-style ASCII loader. */
		indicator?: Snippet;
		/** Override any built-in string, including the default phrases. */
		labels?: Partial<LoadingStatesMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const CASCADE_STAGGER = 25;
	const ASCII_FRAMES = ['|', '/', '-', '\\'];
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import {
		TEXT_SHIMMER_CLASS_NAME,
		TEXT_SHIMMER_HIGHLIGHT_CLASS_NAME,
		TEXT_SHIMMER_KEYFRAMES
	} from '../../../text-shimmer';
	import { cn } from '../../../utils';
	import TextScramble from '../../motion/text-scramble.svelte';
	import { loadingStatesMessages } from './messages';

	let {
		phrases,
		variant = 'cascade',
		interval = 1800,
		shimmerDuration = 2.2,
		indicator,
		labels,
		class: className
	}: ReasoningTextProps = $props();

	const t = useMessages('loadingStates', loadingStatesMessages, () => labels);
	const reduce = useReducedMotion();

	let index = $state(0);
	let frameIndex = $state(0);

	const statusId = untrack(() => `beui-reasoning-${Math.random().toString(36).slice(2, 10)}`);

	const safePhrases = $derived(
		phrases && phrases.length > 0
			? phrases
			: [t('phraseThinking'), t('phraseReading'), t('phraseConnecting'), t('phraseForming')]
	);
	const phrase = $derived(safePhrases[index % safePhrases.length]);
	const longestPhrase = $derived(
		safePhrases.reduce((longest, current) =>
			current.length > longest.length ? current : longest
		)
	);

	$effect(() => {
		const count = safePhrases.length;
		if (count < 2) return;
		const timer = window.setInterval(() => {
			index = (index + 1) % count;
		}, Math.max(600, interval));
		return () => window.clearInterval(timer);
	});

	// The default indicator cycles terminal-style frames; the motion Loader
	// has no Svelte port yet, so the cycle lives here.
	$effect(() => {
		if (reduce.current) return;
		const timer = window.setInterval(() => {
			frameIndex = (frameIndex + 1) % ASCII_FRAMES.length;
		}, 160);
		return () => window.clearInterval(timer);
	});

	const cascadeText = $derived(`${phrase}…`);
	const settleMs = $derived(cascadeText.length * CASCADE_STAGGER + 200);
</script>

{@html `<style>${TEXT_SHIMMER_KEYFRAMES}</style>`}
<span
	role="status"
	aria-live="polite"
	aria-labelledby={statusId}
	class={cn(
		'inline-flex items-center gap-2 text-sm font-medium text-muted-foreground',
		className
	)}
>
	<span
		aria-hidden="true"
		class="inline-flex size-3 shrink-0 items-center justify-center"
	>
		{#if indicator}
			{@render indicator()}
		{:else}
			<span class="text-[14px] leading-none">
				{reduce.current ? '-' : ASCII_FRAMES[frameIndex]}
			</span>
		{/if}
	</span>

	<span aria-hidden="true" class="grid overflow-hidden text-left">
		<span class="invisible col-start-1 row-start-1 whitespace-nowrap">
			{longestPhrase}…
		</span>
		{#if variant === 'cascade'}
			{#if reduce.current}
				<span
					class={cn(
						'col-start-1 row-start-1 inline-block justify-self-start whitespace-pre',
						TEXT_SHIMMER_CLASS_NAME
					)}
					style="animation: beui-text-shimmer {shimmerDuration}s linear infinite;"
				>
					{cascadeText}
				</span>
			{:else}
				<!-- The letters land plain; one highlight layer over the whole
				     phrase carries the shimmer, so it sweeps across instead of
				     every letter pulsing at once. It fades in as the last letter settles. -->
				{#key phrase}
					<span
						class="relative col-start-1 row-start-1 inline-block justify-self-start whitespace-pre [font-kerning:none] [font-variant-ligatures:none]"
					>
						{#each cascadeText.split('') as character, characterIndex (characterIndex)}
							<span
								class="reasoning-char inline-block whitespace-pre text-muted-foreground will-change-[opacity,transform]"
								style="animation-delay: {characterIndex * CASCADE_STAGGER}ms;"
							>
								{character}
							</span>
						{/each}
						<span
							aria-hidden="true"
							class={cn(
								'pointer-events-none absolute inset-0 whitespace-pre',
								TEXT_SHIMMER_HIGHLIGHT_CLASS_NAME
							)}
							style="animation: beui-text-shimmer {shimmerDuration}s linear infinite, reasoning-fade 300ms cubic-bezier(0.16, 1, 0.3, 1) {settleMs}ms both;"
						>
							{cascadeText}
						</span>
					</span>
				{/key}
			{/if}
		{:else if variant === 'scramble'}
			<TextScramble
				text={cascadeText}
				class={cn(
					'col-start-1 row-start-1 justify-self-start tabular-nums',
					TEXT_SHIMMER_CLASS_NAME
				)}
				style="animation: beui-text-shimmer {shimmerDuration}s linear infinite;"
			/>
		{:else}
			{#key phrase}
				<span
					class={cn(
						'col-start-1 row-start-1 inline-block justify-self-start whitespace-nowrap will-change-[opacity,transform]',
						TEXT_SHIMMER_CLASS_NAME,
						reduce.current ? 'reasoning-swap-reduced' : 'reasoning-swap'
					)}
					style="animation: beui-text-shimmer {shimmerDuration}s linear infinite, {reduce.current
						? 'reasoning-swap-reduced'
						: 'reasoning-swap'} {reduce.current ? 120 : 200}ms cubic-bezier(0.16, 1, 0.3, 1) both;"
				>
					{phrase}…
				</span>
			{/key}
		{/if}
	</span>

	<span id={statusId} class="sr-only">
		{phrase}
	</span>
</span>

<style>
	.reasoning-char {
		animation: reasoning-char 450ms cubic-bezier(0.34, 1.3, 0.64, 1) both;
	}
	@keyframes reasoning-char {
		from {
			opacity: 0;
			transform: translateY(100%);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	@keyframes reasoning-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes reasoning-swap {
		from {
			opacity: 0;
			transform: translateY(3px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	@keyframes reasoning-swap-reduced {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.reasoning-char {
			animation: reasoning-fade 120ms ease-out both;
		}
	}
</style>
