<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export const clapButtonMessages = {
		label: 'Clap, {count} claps',
		labelMax: 'Clap, {count} claps, limit reached',
		streak: '+{count}',
		max: '{max} max'
	};

	export type ClapButtonMessages = typeof clapButtonMessages;

	export interface ClapButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Total claps from everyone, including the viewer's, for controlled use (`bind:count`). */
		count?: number;
		/** Total claps it starts with when uncontrolled. Default: 0 */
		defaultCount?: number;
		/** Called with the new total after each clap. */
		onCountChange?: (count: number) => void;
		/** Claps from this viewer, for controlled use (`bind:claps`). */
		claps?: number;
		/** Claps from this viewer it starts with when uncontrolled. Default: 0 */
		defaultClaps?: number;
		/** Called with the viewer's new clap count after each clap. */
		onClapsChange?: (claps: number) => void;
		/** Most claps one viewer can give. At the cap a press shakes the hands instead. Default: 50 */
		maxClaps?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<ClapButtonMessages>;
		/** Play a pop per clap, rising with the streak, and a low tap at the cap. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// The streak bubble stays up this long after the last clap, in ms.
	const STREAK_IDLE_MS = 1000;
	// Holding the button starts auto-clapping after this delay, then claps at a
	// steady rate, in ms. Long enough that a slow tap never repeats.
	const HOLD_DELAY_MS = 380;
	const HOLD_RATE_MS = 120;

	// Five short lines fanning upward from the top of the hands, in degrees
	// from straight up.
	const RAYS = [-64, -32, 0, 32, 64];

	// The hands' pop is a deliberate celebratory beat, a little longer than
	// plain press feedback so rapid taps still read as separate claps.
	const POP_MS = 260;
	// Each hand swings in until the fingertips smack together, then springs
	// back out: fast in, slower out, like a real clap.
	const SMACK_MS = 240;
	const SWING = 14;
	const CLOSE = 1.8;
	// The bubble lands with a bounce, and kicks on every clap of a streak.
	// Looser than the shared springs so the overshoot reads at this size.
	const BUBBLE_SPRING = { stiffness: 520, damping: 15, mass: 0.6 } as const;
	const KICK_MS = 220;
	const SHAKE_MS = 320;
	const RAY_MS = 360;
	const BUBBLE_IN_MS = 240;
	const BUBBLE_OUT_MS = 160;

	const HAND_CLASS = 'absolute size-3.5 transition-[fill-opacity] duration-200';

	type Bubble = { kind: 'streak'; value: number } | { kind: 'max' };
</script>

<script lang="ts">
	import { Hand } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { onDestroy, untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { easeOut } from '../../easing';
	import { formatNumber } from '../../i18n';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { popSound } from '../../sounds/pop';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	let {
		defaultCount = 0,
		defaultClaps = 0,
		count = $bindable(untrack(() => defaultCount)),
		claps = $bindable(untrack(() => defaultClaps)),
		onCountChange,
		onClapsChange,
		maxClaps = 50,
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
		oncontextmenu,
		...rest
	}: ClapButtonProps = $props();

	const t = useMessages('ClapButton', clapButtonMessages, () => labels);
	const loc = useLocale();
	const reduce = useReducedMotion();
	const maxed = $derived(claps >= maxClaps);
	const playPop = useSound(popSound, { enabled: () => sound });
	const playCap = useSound(tapSound, { enabled: () => sound });

	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const bubbleSpringOpts = {
		stiffness: BUBBLE_SPRING.stiffness / BUBBLE_SPRING.mass,
		damping: BUBBLE_SPRING.damping / BUBBLE_SPRING.mass
	};

	const scale = new Spring(1, pressSpringOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !disabled ? 0.95 : 1;
	});

	// Pop / shake / smack motion, driven as short tween sequences with a run
	// token so a rapid tap restarts from the top instead of stacking backs.
	const scopeScale = new Tween(1, { duration: POP_MS, easing: easeOut });
	const scopeRotate = new Tween(0, { duration: POP_MS, easing: easeOut });
	const scopeX = new Tween(0, { duration: SHAKE_MS, easing: easeOut });
	const handLeftRotate = new Tween(0, { duration: SMACK_MS, easing: easeOut });
	const handLeftX = new Tween(0, { duration: SMACK_MS, easing: easeOut });
	const handRightRotate = new Tween(0, { duration: SMACK_MS, easing: easeOut });
	const handRightX = new Tween(0, { duration: SMACK_MS, easing: easeOut });
	let scopeRun = 0;

	const kickY = new Tween(0, { duration: KICK_MS, easing: easeOut });
	const kickScale = new Tween(1, { duration: KICK_MS, easing: easeOut });
	let kickRun = 0;

	let bubbleVisible = $state<Bubble | null>(null);
	let bubbleExiting = $state(false);
	const bubbleY = new Spring(8, bubbleSpringOpts);
	const bubbleScale = new Spring(0.6, bubbleSpringOpts);
	const bubbleOpacity = new Tween(0, { duration: BUBBLE_IN_MS, easing: easeOut });
	let bubbleExitTimer: ReturnType<typeof setTimeout> | undefined;

	// Each clap gets its own burst; 0 means none has played yet.
	let burst = $state(0);

	let streak = 0;
	let idleTimer: ReturnType<typeof setTimeout> | undefined;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let holdLoop: ReturnType<typeof setInterval> | undefined;
	// Set once a hold has clapped, so the click on release adds no extra clap.
	let held = false;

	function stopHold() {
		clearTimeout(holdTimer);
		clearInterval(holdLoop);
		holdTimer = undefined;
		holdLoop = undefined;
	}

	function animateKick() {
		const run = ++kickRun;
		const half = KICK_MS / 2;
		void kickY.set(-4, { duration: half, easing: easeOut });
		void kickScale.set(1.1, { duration: half, easing: easeOut });
		setTimeout(() => {
			if (run !== kickRun) return;
			void kickY.set(0, { duration: half, easing: easeOut });
			void kickScale.set(1, { duration: half, easing: easeOut });
		}, half);
	}

	function animatePop() {
		const run = ++scopeRun;
		const popHalf = POP_MS / 2;
		const smackIn = SMACK_MS * 0.3;
		const smackBack = SMACK_MS - smackIn;
		void scopeX.set(0, { duration: popHalf, easing: easeOut });
		void scopeScale.set(1.14, { duration: popHalf, easing: easeOut });
		void scopeRotate.set(-6, { duration: popHalf, easing: easeOut });
		void handLeftRotate.set(SWING, { duration: smackIn, easing: easeOut });
		void handLeftX.set(CLOSE, { duration: smackIn, easing: easeOut });
		void handRightRotate.set(-SWING, { duration: smackIn, easing: easeOut });
		void handRightX.set(-CLOSE, { duration: smackIn, easing: easeOut });
		setTimeout(() => {
			if (run !== scopeRun) return;
			void scopeScale.set(1, { duration: popHalf, easing: easeOut });
			void scopeRotate.set(0, { duration: popHalf, easing: easeOut });
		}, popHalf);
		setTimeout(() => {
			if (run !== scopeRun) return;
			void handLeftRotate.set(0, { duration: smackBack, easing: easeOut });
			void handLeftX.set(0, { duration: smackBack, easing: easeOut });
			void handRightRotate.set(0, { duration: smackBack, easing: easeOut });
			void handRightX.set(0, { duration: smackBack, easing: easeOut });
		}, smackIn);
	}

	function animateShake() {
		const run = ++scopeRun;
		void scopeScale.set(1, { duration: SHAKE_MS, easing: easeOut });
		void scopeRotate.set(0, { duration: SHAKE_MS, easing: easeOut });
		const steps = [0, -2.5, 2.5, -1.5, 1.5, 0];
		const each = SHAKE_MS / (steps.length - 1);
		steps.slice(1).forEach((x, index) => {
			setTimeout(() => {
				if (run !== scopeRun) return;
				void scopeX.set(x, { duration: each, easing: easeOut });
			}, index * each);
		});
	}

	function hideBubble() {
		if (!bubbleVisible || bubbleExiting) return;
		bubbleExiting = true;
		void bubbleOpacity.set(0, { duration: BUBBLE_OUT_MS, easing: easeOut });
		if (!reduce.current) bubbleY.target = -6;
		bubbleExitTimer = setTimeout(() => {
			bubbleVisible = null;
			bubbleExiting = false;
		}, BUBBLE_OUT_MS + 20);
	}

	function showBubble(next: Bubble, kick: boolean) {
		if (bubbleVisible && !bubbleExiting) {
			bubbleVisible = next;
			if (kick) animateKick();
			return;
		}
		if (bubbleExiting) {
			clearTimeout(bubbleExitTimer);
			bubbleExiting = false;
			bubbleVisible = next;
			bubbleY.target = 0;
			bubbleScale.target = 1;
			void bubbleOpacity.set(1, { duration: BUBBLE_IN_MS, easing: easeOut });
			if (kick) animateKick();
			return;
		}
		// A new bubble springs in from below and small.
		bubbleVisible = next;
		bubbleExiting = false;
		void bubbleY.set(reduce.current ? 0 : 8, { instant: true });
		void bubbleScale.set(reduce.current ? 1 : 0.6, { instant: true });
		void bubbleOpacity.set(0, { duration: 0 });
		bubbleY.target = 0;
		bubbleScale.target = 1;
		void bubbleOpacity.set(1, { duration: BUBBLE_IN_MS, easing: easeOut });
	}

	function clap() {
		clearTimeout(idleTimer);
		idleTimer = setTimeout(() => {
			streak = 0;
			hideBubble();
		}, STREAK_IDLE_MS);

		if (claps >= maxClaps) {
			stopHold();
			showBubble({ kind: 'max' }, false);
			playCap({ pitch: 0.7 });
			if (!reduce.current) animateShake();
			return;
		}

		const nextClaps = claps + 1;
		const nextCount = count + 1;
		streak += 1;
		showBubble({ kind: 'streak', value: streak }, streak > 1);
		playPop({ pitch: 1 + Math.min(streak, 12) * 0.025 });
		if (!reduce.current) {
			burst += 1;
			animatePop();
		}
		claps = nextClaps;
		count = nextCount;
		onClapsChange?.(nextClaps);
		onCountChange?.(nextCount);
	}

	onDestroy(() => {
		clearTimeout(idleTimer);
		clearTimeout(bubbleExitTimer);
		stopHold();
	});

	$effect(() => {
		if (disabled) stopHold();
	});

	const formatted = $derived(formatNumber(count, loc.locale));
	const bubbleText = $derived(
		bubbleVisible === null
			? ''
			: bubbleVisible.kind === 'max'
				? t('max', { max: formatNumber(maxClaps, loc.locale) })
				: t('streak', { count: formatNumber(bubbleVisible.value, loc.locale) })
	);
</script>

<span class="relative inline-flex">
	<button
		bind:this={element}
		type="button"
		{disabled}
		aria-label={maxed
			? t('labelMax', { count: formatted })
			: t('label', { count: formatted })}
		onpointerdown={(event) => {
			pressed = true;
			onpointerdown?.(event);
			if (event.defaultPrevented || event.button !== 0) return;
			held = false;
			stopHold();
			holdTimer = setTimeout(() => {
				held = true;
				clap();
				holdLoop = setInterval(clap, HOLD_RATE_MS);
			}, HOLD_DELAY_MS);
		}}
		onpointerup={(event) => {
			pressed = false;
			onpointerup?.(event);
			stopHold();
		}}
		onpointerleave={(event) => {
			pressed = false;
			onpointerleave?.(event);
			stopHold();
		}}
		onpointercancel={(event) => {
			pressed = false;
			onpointercancel?.(event);
			stopHold();
		}}
		oncontextmenu={(event) => {
			oncontextmenu?.(event);
			// A long touch would otherwise open the context menu mid-hold.
			if (held || holdTimer !== undefined) event.preventDefault();
		}}
		onclick={(event) => {
			onclick?.(event);
			if (held) {
				held = false;
				return;
			}
			if (event.defaultPrevented) return;
			clap();
		}}
		class={cn(
			'inline-flex h-9 touch-manipulation items-center gap-1.5 rounded-full border pr-3.5 pl-3 text-sm font-medium tabular-nums transition-colors duration-200 select-none [-webkit-touch-callout:none]',
			'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:pointer-events-none disabled:opacity-50',
			claps > 0
				? 'border-primary/30 bg-primary/10 text-primary'
				: 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground',
			className
		)}
		style="transform: scale({scale.current});"
		{...rest}
	>
		<span class="relative inline-flex size-4 shrink-0 items-center justify-center">
			{#if burst > 0 && !reduce.current}
				{#key burst}
					<span aria-hidden="true" class="pointer-events-none absolute inset-0">
						{#each RAYS as angle (angle)}
							<span
								class="absolute top-1/2 left-1/2 size-0"
								style="rotate: {angle}deg;"
							>
								<span
									class="clap-ray absolute top-0 left-0 h-[5px] w-[1.5px] rounded-full bg-primary"
									style="animation-duration: {RAY_MS}ms; animation-timing-function: {EASE_OUT_CSS};"
								></span>
							</span>
						{/each}
					</span>
				{/key}
			{/if}
			<span
				aria-hidden="true"
				class="relative inline-flex size-4"
				style="transform: translateX({scopeX.current}px) scale({scopeScale.current}) rotate({scopeRotate.current}deg);"
			>
				<!-- Each hand swings about its wrist, so the fingertips meet. -->
				<span
					data-hand="left"
					class="absolute inset-0"
					style="transform-origin: 30% 100%; transform: translateX({handLeftX.current}px) rotate({handLeftRotate.current}deg);"
				>
					<Hand
						strokeWidth={2}
						fill="currentColor"
						fill-opacity={claps > 0 ? 0.2 : 0}
						class={cn(HAND_CLASS, 'top-0.5 -left-1 -rotate-[18deg]')}
					/>
				</span>
				<span
					data-hand="right"
					class="absolute inset-0"
					style="transform-origin: 70% 100%; transform: translateX({handRightX.current}px) rotate({handRightRotate.current}deg);"
				>
					<Hand
						strokeWidth={2}
						fill="currentColor"
						fill-opacity={claps > 0 ? 0.2 : 0}
						class={cn(HAND_CLASS, 'top-0.5 -right-1 rotate-[18deg] -scale-x-100')}
					/>
				</span>
			</span>
		</span>
		<span aria-hidden="true">
			<DigitSwap value={formatted} direction="up" />
		</span>
	</button>
	<!-- Decorative: the accessible name already carries the count. -->
	<span
		aria-hidden="true"
		class="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2"
	>
		{#if bubbleVisible}
			<span
				class="inline-flex"
				style="opacity: {bubbleOpacity.current}; transform: translateY({bubbleY.current}px) scale({bubbleScale.current}); transform-origin: 50% 100%;"
			>
				<!-- Inner layer takes the per-clap kick, so it never fights the entrance. -->
				<span
					class="relative inline-flex h-7 items-center rounded-full bg-primary px-2.5 text-[13px] font-semibold tracking-tight whitespace-nowrap text-primary-foreground tabular-nums"
					style="transform-origin: 50% 100%; transform: translateY({kickY.current}px) scale({kickScale.current});"
				>
					<!-- A small tail pointing at the button, so it reads as the
						button speaking rather than a loose chip. -->
					<span
						class="absolute -bottom-[3px] left-1/2 size-2 -translate-x-1/2 rotate-45 rounded-[2px] bg-primary"
					></span>
					<span class="relative">
						<DigitSwap value={bubbleText} direction="up" />
					</span>
				</span>
			</span>
		{/if}
	</span>
</span>

<style>
	.clap-ray {
		animation: beui-clap-ray forwards;
	}
	@keyframes beui-clap-ray {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) translateY(-9px) scaleY(0.4);
		}
		50% {
			opacity: 1;
			transform: translate(-50%, -50%) translateY(-12px) scaleY(0.7);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) translateY(-15px) scaleY(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.clap-ray {
			animation: none;
		}
	}
</style>
