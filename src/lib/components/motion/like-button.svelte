<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const likeButtonMessages = {
		like: 'Like'
	};

	export type LikeButtonMessages = typeof likeButtonMessages;

	export interface LikeButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the viewer has liked it, for controlled use (`bind:liked`). */
		liked?: boolean;
		/** Whether it starts liked when uncontrolled. Default: false */
		defaultLiked?: boolean;
		/** Called with the new state when the button is pressed. */
		onLikedChange?: (liked: boolean) => void;
		/** Likes from everyone else. The viewer's own like is added on top. */
		count?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<LikeButtonMessages>;
		/** Play a soft tap on like and unlike. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// Eight sparks at even angles, alternating near and far so the burst reads as
	// a ring with depth rather than a flat star.
	const SPARKS = Array.from({ length: 8 }, (_, index) => {
		const angle = (index / 8) * Math.PI * 2 - Math.PI / 2;
		const far = index % 2 === 0;
		const distance = far ? 15 : 11;
		return {
			id: index,
			x: Math.cos(angle) * distance,
			y: Math.sin(angle) * distance,
			size: far ? 'size-1' : 'size-[3px]',
			delay: far ? 0.04 : 0.07
		};
	});
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { Heart } from 'lucide-svelte';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	let {
		defaultLiked = false,
		liked = $bindable(untrack(() => defaultLiked)),
		onLikedChange,
		count,
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		disabled = false,
		onclick,
		...rest
	}: LikeButtonProps = $props();

	const t = useMessages('LikeButton', likeButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const play = useSound(tapSound, { enabled: () => sound });

	// Each like gets its own burst; 0 means none has played yet.
	let burst = $state(0);

	// A quick dip on like, sprung back: the heart "takes" the press.
	// No remount, so the fill below keeps its own bloom.
	const heartScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let prevLiked = untrack(() => liked);
	$effect(() => {
		const current = liked;
		untrack(() => {
			if (!prevLiked && current && !reduce.current) {
				void heartScale.set(0.7, { instant: true });
				heartScale.target = 1;
			}
			prevLiked = current;
		});
	});

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		const next = !liked;
		play({ pitch: next ? 1.2 : 0.85 });
		liked = next;
		if (next) burst++;
		onLikedChange?.(next);
	}
</script>

<!--
	A heart toggle. Liking dips the heart, blooms its fill out from the centre
	and throws a ring of sparks while the count rolls up; unliking drains the
	fill back to the centre.
-->
<button
	bind:this={element}
	type="button"
	aria-pressed={liked}
	aria-label={t('like')}
	{disabled}
	onclick={handleClick}
	class={cn(
		'group inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm tabular-nums transition-colors duration-200',
		'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		liked && 'text-rose-500 hover:text-rose-500',
		className
	)}
	{...rest}
>
	<span class="relative inline-flex size-4 items-center justify-center">
		{#if burst > 0 && !reduce.current}
			{#key burst}
				<span aria-hidden="true" class="pointer-events-none absolute inset-0">
					<span
						class="absolute inset-0 rounded-full border-2 border-rose-500/70"
						style="animation: beui-like-ring 400ms {EASE_OUT_CSS} both;"
					></span>
					{#each SPARKS as spark (spark.id)}
						<span
							class={cn('absolute top-1/2 left-1/2 rounded-full bg-rose-500', spark.size)}
							style="--sx:{spark.x}px; --sy:{spark.y}px; animation: beui-like-spark 420ms {EASE_OUT_CSS} both; animation-delay: {spark.delay *
								1000}ms;"
						></span>
					{/each}
				</span>
			{/key}
		{/if}
		<span
			aria-hidden="true"
			class="relative inline-flex"
			style="transform: scale({heartScale.current});"
		>
			<Heart class="size-4" />
			<!-- The fill blooms from the centre on like, and drains back to it. -->
			<span
				class="absolute inset-0 inline-flex"
				style="clip-path: circle({liked
					? 75
					: 0}% at 50% 55%); transition: clip-path {reduce.current
					? 0
					: liked
						? 320
						: 180}ms {EASE_OUT_CSS};"
			>
				<Heart class="size-4 fill-current" />
			</span>
		</span>
	</span>
	{#if count !== undefined}
		<DigitSwap value={count + (liked ? 1 : 0)} direction={liked ? 'up' : 'down'} />
	{/if}
</button>

<style>
	@keyframes beui-like-ring {
		from {
			opacity: 1;
			transform: scale(0.3);
		}
		to {
			opacity: 0;
			transform: scale(1.9);
		}
	}
	@keyframes beui-like-spark {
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
