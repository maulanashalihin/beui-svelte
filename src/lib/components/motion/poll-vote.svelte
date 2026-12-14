<script lang="ts" module>
	export const pollVoteMessages = {
		poll: 'Poll',
		percent: '{label}, {percent}%',
		voted: 'You voted for {label}',
		votes: '{count} votes'
	};

	export type PollVoteMessages = typeof pollVoteMessages;

	export type PollOption = {
		/** Unique key for the choice, passed to `onValueChange` on a vote. */
		id: string;
		/** Text shown on the choice's row. */
		label: string;
		/** Votes before the viewer's; their vote adds 1 to the share. */
		votes: number;
	};

	export interface PollVoteProps {
		/** The choices, each with an id, label and vote count before the viewer's vote. */
		options: PollOption[];
		/** The viewer's choice, or null before they vote (`bind:value`). */
		value?: string | null;
		/** The initial choice when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the option id when the viewer votes or changes their vote. */
		onValueChange?: (value: string | null) => void;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<PollVoteMessages>;
		/** Play a crisp select on a vote. Off by default; a `SoundProvider` can mute it app-wide. Default: false */
		sound?: boolean;
		/** Classes merged onto the root fieldset. */
		class?: string;
	}

	// After a first vote your bar fills first and the rest follow a beat apart.
	const STAGGER = 0.06;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';

	let {
		options,
		defaultValue = null,
		value = $bindable(untrack(() => defaultValue)),
		onValueChange,
		labels,
		sound = false,
		class: className
	}: PollVoteProps = $props();

	const t = useMessages('PollVote', pollVoteMessages, () => labels);
	const reduce = useReducedMotion();
	const play = useSound(selectSound, { enabled: () => sound });

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);
	const springOpts = (s: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: s.stiffness / s.mass,
		damping: s.damping / s.mass
	});

	const voted = $derived(value !== null && value !== undefined);
	const base = $derived(options.reduce((sum, option) => sum + option.votes, 0));
	const total = $derived(base + (voted ? 1 : 0));
	const chosen = $derived(options.find((option) => option.id === value) ?? null);
	const chosenIndex = $derived(options.findIndex((option) => option.id === value));

	function shareOf(option: PollOption): number {
		return total === 0 ? 0 : ((option.votes + (option.id === value ? 1 : 0)) / total) * 100;
	}

	// Remember the vote before this one: a first vote fills in a wave, a
	// moved vote shifts every bar together.
	let fromValue = $state(untrack(() => value ?? null));
	let prevValue = untrack(() => value ?? null) as string | null;
	$effect(() => {
		const current = value ?? null;
		if (current === prevValue) return;
		fromValue = prevValue;
		prevValue = current;
	});
	const moved = $derived(fromValue !== null && voted);

	// Per-option motion objects, keyed by option id.
	const barSprings = new Map<string, Spring<number>>();
	const countTweens = new Map<string, Tween<number>>();
	const slideTweens = new Map<string, Tween<number>>();
	const pressSprings = new Map<string, Spring<number>>();

	function barSpring(option: PollOption): Spring<number> {
		let spring = barSprings.get(option.id);
		if (!spring) {
			spring = new Spring(voted ? shareOf(option) / 100 : 0, springOpts(SPRING_LAYOUT));
			barSprings.set(option.id, spring);
		}
		return spring;
	}
	function countTween(option: PollOption): Tween<number> {
		let tween = countTweens.get(option.id);
		if (!tween) {
			tween = new Tween(voted ? shareOf(option) : 0, { duration: 700, easing: easeOut });
			countTweens.set(option.id, tween);
		}
		return tween;
	}
	function slideTween(id: string): Tween<number> {
		let tween = slideTweens.get(id);
		if (!tween) {
			tween = new Tween(voted ? 1 : 0, { duration: 200, easing: easeOut });
			slideTweens.set(id, tween);
		}
		return tween;
	}
	function pressSpring(id: string): Spring<number> {
		let spring = pressSprings.get(id);
		if (!spring) {
			spring = new Spring(1, springOpts(SPRING_PRESS));
			pressSprings.set(id, spring);
		}
		return spring;
	}

	type MarkMotion = { scale: Spring<number>; opacity: Tween<number>; draw: Tween<number> };
	const markMotions = new Map<string, MarkMotion>();
	function markMotion(id: string): MarkMotion {
		let motion = markMotions.get(id);
		if (!motion) {
			const on = id === value;
			motion = {
				scale: new Spring(on ? 1 : 0, springOpts(SPRING_PRESS)),
				opacity: new Tween(on ? 1 : 0, { duration: 200, easing: easeOut }),
				draw: new Tween(on ? 1 : 0, { duration: 260, easing: easeOut })
			};
			markMotions.set(id, motion);
		}
		return motion;
	}

	const totalTween = new Tween(untrack(() => total), { duration: 700, easing: easeOut });

	let barTimers: ReturnType<typeof setTimeout>[] = [];

	$effect(() => {
		const isVoted = voted;
		const isReduce = reduce.current;
		const isMoved = moved;
		const currentValue = value ?? null;
		const currentTotal = total;
		const currentOptions = options;
		const currentChosenIndex = chosenIndex;
		for (const t of barTimers) clearTimeout(t);
		barTimers = [];
		for (const option of currentOptions) {
			const mine = option.id === currentValue;
			const percent = isVoted
				? currentTotal === 0
					? 0
					: ((option.votes + (mine ? 1 : 0)) / currentTotal) * 100
				: 0;
			const order = mine ? 0 : option.id === currentOptions[currentChosenIndex]?.id
				? 0
				: currentChosenIndex === -1
					? currentOptions.indexOf(option)
					: currentOptions.indexOf(option) < currentChosenIndex
						? currentOptions.indexOf(option) + 1
						: currentOptions.indexOf(option);
			const delay = isReduce || isMoved || !isVoted ? 0 : order * STAGGER * 1000;
			const spring = barSpring(option);
			if (isReduce) {
				spring.set(percent / 100, { instant: true });
			} else if (delay > 0) {
				barTimers.push(setTimeout(() => (spring.target = percent / 100), delay));
			} else {
				spring.target = percent / 100;
			}
			const tween = countTween(option);
			tween.set(percent, {
				duration: isReduce ? 0 : 700,
				delay,
				easing: easeOut
			});
			const slide = slideTween(option.id);
			if (isVoted) {
				slide.set(1, { duration: isReduce ? 0 : 200, delay, easing: easeOut });
			} else {
				slide.set(0, { duration: isReduce ? 0 : 140, easing: easeIn });
			}
		}
		totalTween.set(currentTotal, {
			duration: isReduce ? 0 : 700,
			easing: easeOut
		});
		return () => {
			for (const t of barTimers) clearTimeout(t);
		};
	});

	// Radio marks: fill with a pop and draw a check on your pick.
	$effect(() => {
		const currentValue = value ?? null;
		const isReduce = reduce.current;
		for (const option of options) {
			const mine = option.id === currentValue;
			const motion = markMotion(option.id);
			if (mine) {
				if (isReduce) {
					motion.scale.set(1, { instant: true });
					motion.opacity.set(1, { duration: 0 });
					motion.draw.set(1, { duration: 0 });
				} else {
					motion.scale.target = 1;
					motion.opacity.set(1, { duration: 200, easing: easeOut });
					motion.draw.set(1, { duration: 260, delay: 80, easing: easeOut });
				}
			} else {
				motion.scale.target = 0;
				motion.opacity.set(0, { duration: isReduce ? 0 : 140, easing: easeIn });
				motion.draw.set(0, { duration: isReduce ? 0 : 100, easing: easeOut });
			}
		}
	});

	function vote(option: PollOption) {
		if (option.id === value) return;
		play();
		value = option.id;
		onValueChange?.(option.id);
	}
</script>

{#snippet mark(option: PollOption)}
	{@const motion = markMotion(option.id)}
	<span
		class={cn(
			'relative grid size-4 shrink-0 place-items-center rounded-full border transition-colors duration-200',
			option.id === value ? 'border-primary' : 'border-muted-foreground/40'
		)}
	>
		<span
			class="absolute -inset-px rounded-full bg-primary will-change-[opacity,transform]"
			style="transform: scale({motion.scale.current}); opacity: {motion.opacity.current};"
		></span>
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class="relative size-2.5 text-primary-foreground"
		>
			<path
				d="M5 12.5l4.5 4.5L19 7.5"
				pathLength="100"
				style="stroke-dasharray: 100; stroke-dashoffset: {100 * (1 - motion.draw.current)}; opacity: {motion.draw.current > 0 ? 1 : 0};"
			/>
		</svg>
	</span>
{/snippet}

{#snippet countText(tween: Tween<number>, format: (value: number) => string)}
	<span class="tabular-nums">{format(Math.round(tween.current))}</span>
{/snippet}

<fieldset
	aria-label={t('poll')}
	class={cn('flex w-full max-w-xs min-w-0 flex-col gap-2', className)}
>
	{#each options as option, index (option.id)}
		{@const mine = option.id === value}
		{@const percent = voted ? shareOf(option) : 0}
		{@const slide = slideTween(option.id)}
		<button
			type="button"
			aria-pressed={mine}
			aria-label={voted
				? t('percent', { label: option.label, percent: Math.round(percent) })
				: option.label}
			onpointerdown={() => {
				if (!reduce.current && !mine) pressSpring(option.id).target = 0.98;
			}}
			onpointerup={() => (pressSpring(option.id).target = 1)}
			onpointerleave={() => (pressSpring(option.id).target = 1)}
			onpointercancel={() => (pressSpring(option.id).target = 1)}
			onclick={() => vote(option)}
			class={cn(
				'relative isolate flex h-10 items-center justify-between gap-3 overflow-hidden rounded-full border px-3 text-left text-sm transition-colors duration-200',
				'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
				mine ? 'border-primary/40 font-medium text-foreground' : 'border-border text-foreground',
				!voted && 'hover:bg-muted/60'
			)}
			style="transform: scale({pressSpring(option.id).current});"
		>
			<!-- The bar: a full-width layer scaled from the left to its share. -->
			<span
				aria-hidden="true"
				class={cn(
					'absolute inset-0 -z-10 origin-left transition-colors duration-200 will-change-transform',
					mine ? 'bg-primary/15' : 'bg-muted'
				)}
				style="transform: scaleX({barSpring(option).current});"
			></span>
			<span class="flex min-w-0 items-center gap-2.5">
				{@render mark(option)}
				<span class="truncate">{option.label}</span>
			</span>
			<!-- The share slides in from the right as it starts counting. -->
			<span
				aria-hidden="true"
				class={cn('shrink-0 will-change-[opacity,transform]', mine ? 'text-primary' : 'text-muted-foreground')}
				style="opacity: {slide.current}; transform: translateX({(1 - slide.current) * (reduce.current ? 0 : 6)}px);"
			>
				{@render countText(countTween(option), (current) => `${current}%`)}
			</span>
		</button>
	{/each}
	<span class="px-1 text-xs text-muted-foreground">
		{@render countText(totalTween, (count) => t('votes', { count }))}
	</span>
	<span aria-live="polite" class="sr-only">
		{chosen ? t('voted', { label: chosen.label }) : ''}
	</span>
</fieldset>
