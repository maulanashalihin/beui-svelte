<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const upvoteButtonMessages = {
		upvote: 'Upvote'
	};

	export type UpvoteButtonMessages = typeof upvoteButtonMessages;

	export type UpvoteButtonOrientation = 'vertical' | 'horizontal';

	export interface UpvoteButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the viewer has voted, for controlled use (`bind:voted`). */
		voted?: boolean;
		/** Whether the viewer starts voted when uncontrolled. Default: false */
		defaultVoted?: boolean;
		/** Called with the next state when the viewer votes or takes it back. */
		onVotedChange?: (voted: boolean) => void;
		/** Votes from everyone else. The viewer's own vote is added on top. */
		count: number;
		/** Stack the arrow above the count, or place them side by side. Default: "vertical" */
		orientation?: UpvoteButtonOrientation;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<UpvoteButtonMessages>;
		/** Play a rising snap on vote and a falling one on unvote. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { ArrowBigUp } from 'lucide-svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { toggleOffSound, toggleOnSound } from '../../sounds/toggle';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	// The fill rises like a level (0.34s) and drains a little faster (0.24s).
	// The leaving arrow crosses in 0.16s; the +1 floats for 0.6s.
	type ArrowLayer = {
		id: number;
		filled: boolean;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	let {
		defaultVoted = false,
		voted = $bindable(untrack(() => defaultVoted)),
		onVotedChange,
		count,
		orientation = 'vertical',
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		disabled = false,
		onclick,
		onpointerdown,
		onpointerup,
		onpointerleave,
		onpointercancel,
		...rest
	}: UpvoteButtonProps = $props();

	const t = useMessages('UpvoteButton', upvoteButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const playVote = useSound(toggleOnSound, { enabled: () => sound });
	const playUnvote = useSound(toggleOffSound, { enabled: () => sound });

	const vertical = $derived(orientation === 'vertical');

	// Press feedback while tapped.
	const scale = new Spring(1, pressOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.94 : 1;
	});

	// Counts every toggle, so each one swaps the arrow; votes alone replay the +1.
	let toggles = $state(0);
	let votes = $state(0);

	// The arrow travels through its slot: a vote sends the old arrow out the top
	// as the new one rises in from below; taking it back runs the other way.
	let layers = $state<ArrowLayer[]>([]);
	let started = false;
	$effect(() => {
		const id = toggles;
		untrack(() => {
			if (layers.some((l) => l.id === id && !l.exiting)) {
				started = true;
				return;
			}
			const layer: ArrowLayer = {
				id,
				filled: !!voted,
				progress: new Spring(started && !reduce.current ? 0 : 1, swapOpts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 160, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 180);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});

	function arrowStyle(layer: ArrowLayer): string {
		if (reduce.current) return 'opacity: 1;';
		const dir = voted ? 1 : -1;
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `transform: translateY(${-dir * 110 * q}%);`;
		}
		const p = layer.progress.current;
		return `transform: translateY(${dir * 110 * (1 - p)}%);`;
	}

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		const next = !voted;
		if (next) playVote();
		else playUnvote();
		voted = next;
		toggles++;
		if (next) votes++;
		onVotedChange?.(next);
	}
</script>

<!--
	A vote toggle where the vote rises through the button: the pill fills
	with colour from the bottom, the arrow shoots out the top as a filled one
	rises in behind it, a +1 floats away and the count rolls up. Taking the
	vote back drains the fill and runs it all downward.
-->
<span class="relative inline-flex">
	<!-- The +1 floats above the button, outside its clipping. -->
	{#if voted && votes > 0 && !reduce.current}
		{#key votes}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute -top-1 left-1/2 text-xs font-medium text-primary tabular-nums"
				style="animation: beui-upvote-float 600ms {EASE_OUT_CSS} both;"
			>
				+1
			</span>
		{/key}
	{/if}
	<button
		bind:this={element}
		type="button"
		aria-pressed={voted}
		aria-label={t('upvote')}
		{disabled}
		onclick={handleClick}
		onpointerdown={(event) => {
			pressed = true;
			onpointerdown?.(event);
		}}
		onpointerup={(event) => {
			pressed = false;
			onpointerup?.(event);
		}}
		onpointerleave={(event) => {
			pressed = false;
			onpointerleave?.(event);
		}}
		onpointercancel={(event) => {
			pressed = false;
			onpointercancel?.(event);
		}}
		class={cn(
			'relative isolate inline-flex items-center justify-center overflow-hidden border text-sm font-medium tabular-nums transition-colors duration-200',
			'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:pointer-events-none disabled:opacity-50',
			vertical
				? 'min-w-12 flex-col gap-0.5 rounded-2xl px-2.5 py-2'
				: 'h-9 gap-1.5 rounded-full pr-3.5 pl-2.5',
			voted ? 'border-primary text-primary-foreground' : 'border-border text-foreground hover:bg-muted/60',
			className
		)}
		style="transform: scale({scale.current});"
		{...rest}
	>
		<!-- The fill: rises from the bottom on a vote, drains back down. -->
		<span
			aria-hidden="true"
			class="absolute inset-0 -z-10 bg-primary"
			style="clip-path: inset({voted
				? '0% 0 0 0'
				: '100% 0 0 0'}); transition: clip-path {reduce.current
				? 0
				: voted
					? 340
					: 240}ms {EASE_OUT_CSS};"
		></span>
		<span aria-hidden="true" class="relative inline-flex size-[18px] overflow-hidden">
			{#if reduce.current}
				<span class="absolute inset-0 inline-flex">
					<ArrowBigUp class={cn('size-[18px]', voted && 'fill-current')} strokeWidth={2} />
				</span>
			{:else}
				{#each layers as layer (layer)}
					<span
						class="absolute inset-0 inline-flex"
						style={arrowStyle(layer)}
					>
						<ArrowBigUp
							class={cn('size-[18px]', layer.filled && 'fill-current')}
							strokeWidth={2}
						/>
					</span>
				{/each}
			{/if}
		</span>
		<DigitSwap value={count + (voted ? 1 : 0)} direction={voted ? 'up' : 'down'} />
	</button>
</span>

<style>
	@keyframes beui-upvote-float {
		0% {
			opacity: 0;
			transform: translate(-50%, 0) translateY(4px);
		}
		50% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(-50%, 0) translateY(-18px);
		}
	}
</style>
