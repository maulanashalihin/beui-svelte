<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const starRatingMessages = {
		rating: 'Rating',
		star: '{value} of {max} stars'
	};

	export type StarRatingMessages = typeof starRatingMessages;

	export interface StarRatingProps {
		/** Selected stars, 0 for none (`bind:value`). */
		value?: number;
		/** The initial rating when uncontrolled. Default: 0 */
		defaultValue?: number;
		/** Called with the new rating when a star is picked. */
		onValueChange?: (value: number) => void;
		/** Number of stars. Default: 5 */
		max?: number;
		/** Shows the value without taking input. Default: false */
		readOnly?: boolean;
		/** Dims the stars and stops input. Default: false */
		disabled?: boolean;
		/** Star size in pixels. Default: 20 */
		size?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<StarRatingMessages>;
		/** Play a select whose pitch rises with the rating. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// One beat per star (0.06s), so a new rating travels along the row as a wave.
	const STAGGER_S = 0.06;

	// Six sparks around the chosen star, alternating near and far.
	const SPARKS = Array.from({ length: 6 }, (_, index) => {
		const angle = (index / 6) * Math.PI * 2 - Math.PI / 2;
		const distance = index % 2 === 0 ? 1 : 0.72;
		return {
			id: index,
			x: Math.cos(angle) * distance,
			y: Math.sin(angle) * distance,
			far: index % 2 === 0
		};
	});

	type Sweep = { from: number; to: number };
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { Star } from 'lucide-svelte';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	let {
		defaultValue = 0,
		value = $bindable(untrack(() => defaultValue)),
		onValueChange,
		max = 5,
		readOnly = false,
		disabled = false,
		size = 20,
		labels,
		sound = false,
		class: className
	}: StarRatingProps = $props();

	const t = useMessages('StarRating', starRatingMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const playSelect = useSound(selectSound, { enabled: () => sound });

	let rootEl = $state<HTMLDivElement | null>(null);
	let hover = $state<number | null>(null);
	// The last change, so fills wave left to right and drains right to left.
	// A hover clears it: previews change at once.
	let sweep = $state<Sweep | null>(null);
	// Each change to play out: the wave, the pop and the sparks. Its id replays
	// them even when the same star is chosen again.
	let play = $state<(Sweep & { id: number }) | null>(null);

	const interactive = $derived(!readOnly && !disabled);
	const previewing = $derived(interactive && canHover.current && hover !== null);
	const shown = $derived(previewing ? (hover as number) : value);
	const stars = $derived(Array.from({ length: max }, (_, index) => index + 1));
	// Roving tab stop: the checked star, or the first one when nothing is rated.
	const tabStop = $derived(Math.max(1, Math.min(value, max)));
	const burst = $derived(play && play.to > 0 ? { star: play.to, id: play.id } : null);

	// Any change of value plays, whether it came from a click, a key, or a
	// parent setting `value`. The hover preview counts as what was lit.
	let seen = untrack(() => value);
	$effect(() => {
		const current = value;
		untrack(() => {
			if (seen === current) return;
			const wasPreviewing = interactive && canHover.current && hover !== null;
			const shownThen = wasPreviewing ? (hover as number) : seen;
			const from = wasPreviewing ? Math.min(seen, shownThen) : seen;
			seen = current;
			sweep = { from, to: current };
			play = { from, to: current, id: (play?.id ?? 0) + 1 };
		});
	});

	function starButton(star: number): HTMLButtonElement | undefined {
		return rootEl?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[star - 1];
	}

	// The hops and the pop are played on the star faces directly, once per
	// change (play.id marks each one).
	$effect(() => {
		const current = play;
		if (!current) return;
		void current.id;
		untrack(() => {
			if (reduce.current || current.to === 0) return;
			const face = (star: number) =>
				starButton(star)?.querySelector<HTMLElement>('[data-star-face]');
			const { from, to } = current;
			const start = to > from ? from + 1 : to;
			for (let star = start; star < to; star++) {
				face(star)?.animate(
					[
						{ transform: 'translateY(0px) rotate(0deg)' },
						{ transform: 'translateY(-6px) rotate(-12deg)' },
						{ transform: 'translateY(0px) rotate(0deg)' }
					],
					{ duration: 420, easing: EASE_OUT_CSS, delay: (star - start) * STAGGER_S * 1000 }
				);
			}
			const delay = Math.max(0, to - start) * STAGGER_S * 1000;
			face(to)?.animate(
				[
					{ transform: 'scale(0.6) rotate(-20deg)' },
					{ transform: 'scale(1) rotate(0deg)' }
				],
				{ duration: 340, easing: EASE_OUT_CSS, delay }
			);
		});
	});

	// Hover lift lives on its own layer, so it never fights the hop and pop
	// played on the face inside.
	let liftSprings: Spring<number>[] = [];
	function liftSpring(index: number): Spring<number> {
		if (!liftSprings[index]) liftSprings[index] = new Spring(0, pressOpts);
		return liftSprings[index]!;
	}
	$effect(() => {
		const currentHover = hover;
		const isPreviewing = previewing;
		const isReduced = reduce.current;
		const count = max;
		untrack(() => {
			for (let i = 0; i < count; i++) {
				const spring = liftSprings[i];
				if (spring) spring.target = isPreviewing && currentHover === i + 1 && !isReduced ? -3 : 0;
			}
		});
	});

	/** Where a star sits in the current wave, in seconds. */
	function waveDelay(star: number): number {
		if (reduce.current || !sweep) return 0;
		const { from, to } = sweep;
		if (to > from && star > from && star <= to) return (star - from - 1) * STAGGER_S;
		if (to < from && star > to && star <= from) return (from - star) * STAGGER_S;
		return 0;
	}

	function select(next: number) {
		if (!interactive) return;
		const clamped = Math.max(1, Math.min(max, next));
		// Rises about a semitone per star, so the rating can be heard.
		playSelect({ pitch: 2 ** ((clamped - 1) / 12) });
		// Choosing the star that is already set replays its pop; any other
		// choice plays through the value change above.
		if (clamped === value) {
			play = { from: value, to: value, id: (play?.id ?? 0) + 1 };
			return;
		}
		value = clamped;
		onValueChange?.(clamped);
	}

	function handleKeyDown(event: KeyboardEvent, star: number) {
		const moves: Record<string, number> = {
			ArrowRight: star + 1,
			ArrowUp: star + 1,
			ArrowLeft: star - 1,
			ArrowDown: star - 1,
			Home: 1,
			End: max
		};
		const target = moves[event.key];
		if (target === undefined) return;
		event.preventDefault();
		const next = Math.max(1, Math.min(max, target));
		starButton(next)?.focus();
		select(next);
	}
</script>

<!--
	A star rating built as a radio group. A new rating sends a wave down the
	row: each newly lit star hops and fills in turn, and the chosen star lands
	last with a pop and a burst of sparks. Lowering it drains the stars right
	to left. Hovering lifts the star under the pointer and previews the fill.
-->
<!-- The roving tabindex lives on the radios; the group itself is not a tab stop. -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	bind:this={rootEl}
	role="radiogroup"
	aria-label={t('rating')}
	aria-readonly={readOnly || undefined}
	aria-disabled={disabled || undefined}
	onpointerleave={() => (hover = null)}
	class={cn('inline-flex items-center', disabled && 'opacity-50', className)}
>
	{#each stars as star (star)}
		{@const filled = star <= shown}
		{@const delay = previewing ? 0 : waveDelay(star)}
		{@const sparks = burst?.star === star && !reduce.current ? burst : null}
		<button
			type="button"
			role="radio"
			aria-checked={star === value}
			aria-label={t('star', { value: star, max })}
			tabindex={star === tabStop ? 0 : -1}
			{disabled}
			onclick={() => select(star)}
			onkeydown={(event) => handleKeyDown(event, star)}
			onpointerenter={() => {
				if (!interactive) return;
				hover = star;
				sweep = null;
			}}
			class={cn(
				'relative inline-flex items-center justify-center rounded-full p-0.5',
				'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
				interactive ? 'cursor-pointer' : 'cursor-default',
				readOnly && 'pointer-events-none'
			)}
		>
			{#if sparks}
				{#key sparks.id}
					<span aria-hidden="true" class="pointer-events-none absolute inset-0">
						{#each SPARKS as spark (spark.id)}
							<span
								class={cn(
									'absolute top-1/2 left-1/2 rounded-full bg-amber-400',
									spark.far ? 'size-1' : 'size-[3px]'
								)}
								style="--sx:{spark.x * size}px; --sy:{spark.y * size}px; animation: beui-star-spark 450ms {EASE_OUT_CSS} both; animation-delay: {(delay +
									0.05) *
									1000}ms;"
							></span>
						{/each}
					</span>
				{/key}
			{/if}
			<span
				aria-hidden="true"
				class="inline-flex"
				style="transform: translateY({liftSpring(star - 1).current}px);"
			>
				<span data-star-face="" class="relative inline-flex">
					<Star
						style="width:{size}px; height:{size}px;"
						class="fill-muted text-muted-foreground/30"
					/>
					<!-- The fill blooms from the star's centre, and drains back to it. -->
					<span
						class="absolute inset-0 inline-flex"
						style="clip-path: circle({filled
							? 75
							: 0}% at 50% 55%); transition: clip-path {reduce.current
							? 0
							: previewing
								? 120
								: filled
									? 280
									: 180}ms {EASE_OUT_CSS} {reduce.current || previewing ? 0 : delay * 1000}ms;"
					>
						<Star
							style="width:{size}px; height:{size}px;"
							class={cn(
								'fill-current transition-colors duration-150',
								previewing && shown !== value ? 'text-amber-300' : 'text-amber-400'
							)}
						/>
					</span>
				</span>
			</span>
		</button>
	{/each}
</div>

<style>
	@keyframes beui-star-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) translate(0px, 0px);
		}
		50% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) translate(var(--sx), var(--sy));
		}
	}
</style>
