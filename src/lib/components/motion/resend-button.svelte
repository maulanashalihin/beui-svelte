<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const resendButtonMessages = {
		resend: 'Resend code',
		cooldown: 'Resend in {time}',
		sending: 'Sending',
		sent: 'Code sent',
		wait: 'Available in {time}',
		available: 'You can resend the code now'
	};

	export type ResendButtonMessages = typeof resendButtonMessages;

	export interface ResendButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Length of the cooldown, in seconds. Default: 30 */
		seconds?: number;
		/** Sends the code again. Return a promise to show Sending until it settles; Code sent shows once it resolves, then the cooldown restarts. */
		onResend?: () => unknown;
		/** Start in the cooldown, as right after the first code was sent. Default: true */
		startOnMount?: boolean;
		/** Called once the cooldown ends and the button can be pressed again. */
		onAvailable?: () => void;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<ResendButtonMessages>;
		/** Play a send on press and a ping once it can resend. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	type Phase = 'cooling' | 'ready' | 'sending' | 'sent';

	// Checks the clock a few times a second, so a late timer never skips a digit.
	const TICK_MS = 200;
	// Sending shows at least this long, so a fast request still reads as one.
	const SENDING_MS = 500;
	// How long Code sent holds before the next cooldown starts.
	const SENT_MS = 1200;

	const EXIT_MS = 120;
	const FADE_MS = 160;
	// The countdown growing in or out beside the label, as the pill resizes.
	const RESIZE_MS = 240;
	// One turn per 0.8s, evenly: a spinner should never ease.
	const SPIN_MS = 800;
	// The arrow's full turn as the button wakes, and the check's pop on sent:
	// softer than SPRING_SWAP so the overshoot and wobble read. Specific to
	// these two celebratory beats.
	const WAKE_SPRING = { stiffness: 300, damping: 12, mass: 0.8 } as const;
	const POP_SPRING = { stiffness: 520, damping: 14, mass: 0.6 } as const;

	const linear = (t: number) => t;

	function formatTime(total: number) {
		const minutes = Math.floor(total / 60);
		const rest = total % 60;
		return `${minutes}:${String(rest).padStart(2, '0')}`;
	}

	function isThenable(value: unknown): value is PromiseLike<unknown> {
		return (
			typeof value === 'object' &&
			value !== null &&
			typeof (value as { then?: unknown }).then === 'function'
		);
	}
</script>

<script lang="ts">
	import { Check, LoaderCircle, RotateCw } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { onDestroy, tick, untrack } from 'svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { pingSound } from '../../sounds/ping';
	import { sendSound } from '../../sounds/send';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';
	import TextMorph from './text-morph.svelte';

	let {
		seconds = 30,
		onResend,
		startOnMount = true,
		onAvailable,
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
	}: ResendButtonProps = $props();

	const t = useMessages('ResendButton', resendButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const playSend = useSound(sendSound, { enabled: () => sound });
	const playReady = useSound(pingSound, { enabled: () => sound });
	const descriptionId = untrack(
		() => `beui-resend-${Math.random().toString(36).slice(2, 10)}`
	);

	let phase = $state<Phase>(untrack(() => (startOnMount ? 'cooling' : 'ready')));
	// The length of the running cooldown, fixed when it starts.
	let total = $state(untrack(() => seconds));
	let remaining = $state(untrack(() => seconds));
	// Counts cooldowns, so each one remounts the charge and starts it empty.
	let cycle = $state(0);
	let announcement = $state('');

	let mounted = true;
	let sentTimer: ReturnType<typeof setTimeout> | undefined;
	let sendWaitTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => {
		mounted = false;
		clearTimeout(sentTimer);
		clearTimeout(sendWaitTimer);
	});

	$effect(() => {
		if (phase !== 'cooling') return;
		const end = Date.now() + total * 1000;
		const id = setInterval(() => {
			const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
			remaining = left;
			if (left > 0) return;
			clearInterval(id);
			phase = 'ready';
			announcement = t('available');
			playReady();
			onAvailable?.();
		}, TICK_MS);
		return () => clearInterval(id);
		// Every cooldown is entered from another phase, so `phase` restarts the clock.
	});

	function startCooldown() {
		total = seconds;
		remaining = seconds;
		cycle += 1;
		phase = 'cooling';
	}

	// Code sent holds a beat, then the next cooldown starts charging.
	function confirmSent() {
		phase = 'sent';
		announcement = t('sent');
		sentTimer = setTimeout(() => {
			if (mounted) startCooldown();
		}, SENT_MS);
	}

	async function resend() {
		announcement = '';
		playSend();
		const result = onResend?.();
		if (!isThenable(result)) {
			confirmSent();
			return;
		}
		phase = 'sending';
		const startedAt = Date.now();
		try {
			await result;
		} catch {
			if (mounted) phase = 'ready';
			return;
		}
		const wait = Math.max(0, SENDING_MS - (Date.now() - startedAt));
		sendWaitTimer = setTimeout(() => {
			if (mounted) confirmSent();
		}, wait);
	}

	const ready = $derived(phase === 'ready');
	const filled = $derived(phase !== 'cooling');
	const [before = '', after = ''] = $derived(t('cooldown').split('{time}'));
	const time = $derived(formatTime(remaining));
	const left = $derived(total > 0 ? remaining / total : 0);
	const text = $derived(
		phase === 'cooling'
			? before
			: phase === 'sending'
				? t('sending')
				: phase === 'sent'
					? t('sent')
					: t('resend')
	);

	// Press feedback, only once the button can resend.
	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const swapSpringOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const wakeSpringOpts = {
		stiffness: WAKE_SPRING.stiffness / WAKE_SPRING.mass,
		damping: WAKE_SPRING.damping / WAKE_SPRING.mass
	};
	const popSpringOpts = {
		stiffness: POP_SPRING.stiffness / POP_SPRING.mass,
		damping: POP_SPRING.damping / POP_SPRING.mass
	};

	const scale = new Spring(1, pressSpringOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && ready && !reduce.current && !disabled ? 0.95 : 1;
	});

	// The charge: a primary tint filling the pill left to right as the
	// cooldown runs. Reduced motion steps it once a second instead.
	let chargeMounted = $state(false);
	const chargeOpacity = new Tween(1, { duration: FADE_MS, easing: easeOut });
	let chargeProgress = $state(new Tween(0, { duration: 0, easing: linear }));
	let chargeTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		void phase;
		void cycle;
		untrack(() => {
			clearTimeout(chargeTimer);
			if (phase === 'cooling') {
				chargeMounted = true;
				void chargeOpacity.set(1, { duration: 0 });
				if (!reduce.current) {
					chargeProgress = new Tween(0, { duration: total * 1000, easing: linear });
					chargeProgress.target = 1;
				}
			} else if (chargeMounted) {
				void chargeOpacity.set(0, { duration: FADE_MS, easing: easeOut });
				chargeTimer = setTimeout(() => (chargeMounted = false), FADE_MS + 20);
			}
		});
	});
	$effect(() => {
		return () => clearTimeout(chargeTimer);
	});
	const chargeClip = $derived(
		reduce.current
			? `inset(0 ${Math.round(left * 100)}% 0 0)`
			: `inset(0 ${(1 - chargeProgress.current) * 100}% 0 0)`
	);

	// Arrow, spinner and check trade places in one fixed slot. The
	// arrow stays mounted from cooldown to ready, so it can wake up.
	type IconKind = 'arrow' | 'spinner' | 'check';
	type IconLayer = {
		kind: IconKind;
		progress: Spring<number>;
		arrowRotate: Spring<number>;
		arrowOpacity: Spring<number>;
		checkScale: Spring<number>;
		checkRotate: Spring<number>;
		checkOpacity: Tween<number>;
		exit: Tween<number> | null;
		exiting: boolean;
		exitFrom: { opacity: number; scale: number; rotate: number };
	};
	const iconKind = $derived<IconKind>(
		phase === 'cooling' || phase === 'ready'
			? 'arrow'
			: phase === 'sending'
				? 'spinner'
				: 'check'
	);

	function layerOpacity(layer: IconLayer): number {
		if (layer.exiting && layer.exit)
			return layer.exitFrom.opacity * (1 - layer.exit.current);
		if (layer.kind === 'arrow') return layer.arrowOpacity.current;
		if (layer.kind === 'spinner') return layer.progress.current;
		return layer.checkOpacity.current;
	}
	function layerScale(layer: IconLayer): number {
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return layer.exitFrom.scale + (0.5 - layer.exitFrom.scale) * q;
		}
		if (layer.kind === 'check') return layer.checkScale.current;
		return 0.5 + 0.5 * layer.progress.current;
	}
	function layerRotate(layer: IconLayer): number {
		if (layer.exiting) return layer.exitFrom.rotate;
		if (layer.kind === 'arrow') return layer.arrowRotate.current;
		if (layer.kind === 'check') return layer.checkRotate.current;
		return 0;
	}

	let iconLayers = $state<IconLayer[]>([]);
	let iconStarted = false;
	$effect(() => {
		void iconKind;
		untrack(() => {
			if (iconLayers.some((l) => l.kind === iconKind && !l.exiting)) return;
			const isFirst = !iconStarted;
			const reducedNow = reduce.current;
			const progress = new Spring(isFirst || reducedNow ? 1 : 0, swapSpringOpts);
			if (!isFirst && !reducedNow) progress.target = 1;
			const arrowOpacity = new Spring(
				iconKind === 'arrow'
					? isFirst
						? phase === 'ready'
							? 1
							: 0.5
						: 0
					: 1,
				swapSpringOpts
			);
			const arrowRotate = new Spring(
				iconKind === 'arrow' && isFirst && phase === 'ready' ? 360 : 0,
				wakeSpringOpts
			);
			if (iconKind === 'arrow' && !isFirst) arrowOpacity.target = phase === 'ready' ? 1 : 0.5;
			const checkScale = new Spring(isFirst || reducedNow ? 1 : 0.3, popSpringOpts);
			const checkRotate = new Spring(isFirst || reducedNow ? 0 : -45, popSpringOpts);
			if (!isFirst && !reducedNow) {
				checkScale.target = 1;
				checkRotate.target = 0;
			}
			const checkOpacity = new Tween(isFirst || reducedNow ? 1 : 0, {
				duration: FADE_MS,
				easing: easeOut
			});
			if (!isFirst && !reducedNow)
				void checkOpacity.set(1, { duration: FADE_MS, easing: easeOut });
			const layer: IconLayer = {
				kind: iconKind,
				progress,
				arrowRotate,
				arrowOpacity,
				checkScale,
				checkRotate,
				checkOpacity,
				exit: null,
				exiting: false,
				exitFrom: { opacity: 1, scale: 1, rotate: 0 }
			};
			for (const old of iconLayers) {
				if (old.exiting) continue;
				old.exitFrom = {
					opacity: layerOpacity(old),
					scale: layerScale(old),
					rotate: layerRotate(old)
				};
				old.exiting = true;
				old.exit = new Tween(0, { duration: EXIT_MS, easing: easeOut });
				old.exit.target = 1;
				const departing = old;
				setTimeout(() => {
					iconLayers = iconLayers.filter((l) => l !== departing);
				}, EXIT_MS + 20);
			}
			iconLayers = [...iconLayers, layer];
			iconStarted = true;
		});
	});

	// The arrow's full turn as the button wakes, and its dim while cooling.
	$effect(() => {
		const isReady = phase === 'ready';
		untrack(() => {
			const layer = iconLayers.find((l) => l.kind === 'arrow' && !l.exiting);
			if (!layer) return;
			layer.arrowRotate.target = isReady && !reduce.current ? 360 : 0;
			layer.arrowOpacity.target = isReady ? 1 : 0.5;
		});
	});

	// The countdown growing in or out beside the label, as the pill resizes.
	let timeMounted = $state(false);
	let timeOpen = $state(false);
	let timeMs = $state(RESIZE_MS);
	let timeTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		void phase;
		untrack(() => {
			clearTimeout(timeTimer);
			if (phase === 'cooling') {
				if (!timeMounted) {
					timeMounted = true;
					timeOpen = true;
					timeMs = reduce.current ? FADE_MS : RESIZE_MS;
				} else if (!timeOpen) {
					timeMs = reduce.current ? FADE_MS : RESIZE_MS;
					void tick().then(() => (timeOpen = true));
				}
			} else if (timeMounted) {
				timeMs = reduce.current ? EXIT_MS : RESIZE_MS;
				timeOpen = false;
				timeTimer = setTimeout(() => (timeMounted = false), timeMs + 20);
			}
		});
	});
	$effect(() => {
		return () => clearTimeout(timeTimer);
	});
</script>

<button
	bind:this={element}
	type="button"
	aria-label={t('resend')}
	aria-disabled={!ready || undefined}
	aria-busy={phase === 'sending' || undefined}
	aria-describedby={phase === 'cooling' ? descriptionId : undefined}
	{disabled}
	onpointerdown={(e) => {
		pressed = true;
		onpointerdown?.(e);
	}}
	onpointerup={(e) => {
		pressed = false;
		onpointerup?.(e);
	}}
	onpointerleave={(e) => {
		pressed = false;
		onpointerleave?.(e);
	}}
	onpointercancel={(e) => {
		pressed = false;
		onpointercancel?.(e);
	}}
	onclick={(event) => {
		onclick?.(event);
		if (event.defaultPrevented || !ready || disabled) return;
		void resend();
	}}
	class={cn(
		'relative inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
		'disabled:pointer-events-none disabled:opacity-50',
		filled
			? 'border-primary bg-primary text-primary-foreground'
			: // A faint track, so the uncharged end still reads as part of the pill.
				'cursor-not-allowed border-border-strong bg-foreground/[0.04] text-muted-foreground',
		ready && 'hover:bg-primary/90',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<!-- The charge: a primary tint filling the pill left to right as the
		cooldown runs. Reduced motion steps it once a second instead. -->
	{#if chargeMounted}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute -inset-px rounded-full bg-primary/15"
			style="clip-path: {chargeClip}; opacity: {chargeOpacity.current};"
		></span>
	{/if}

	<!-- Arrow, spinner and check trade places in one fixed slot. The
		arrow stays mounted from cooldown to ready, so it can wake up. -->
	<span aria-hidden="true" class="relative size-4 shrink-0">
		{#each iconLayers as layer (layer)}
			<span
				class="absolute inset-0"
				style="opacity: {layerOpacity(layer)}; transform: scale({layerScale(layer)}) rotate({layerRotate(layer)}deg);"
			>
				{#if layer.kind === 'arrow'}
					<RotateCw class="size-4" strokeWidth={2.25} />
				{:else if layer.kind === 'spinner'}
					<span
						class="block size-4 {reduce.current ? '' : 'resend-spin'}"
						style="animation-duration: {SPIN_MS}ms;"
					>
						<LoaderCircle class="size-4" strokeWidth={2.25} />
					</span>
				{:else}
					<Check class="size-4" strokeWidth={2.75} />
				{/if}
			</span>
		{/each}
	</span>

	<!-- The pill fits the current label: the text swap springs its own width
		as the words change, and the countdown grows in and out beside it.
		The digits are tabular, so the width holds while the seconds roll. -->
	<span
		aria-hidden="true"
		class="relative inline-flex items-baseline whitespace-pre tabular-nums"
	>
		<TextMorph {text} />
		{#if timeMounted}
			<span
				class="inline-grid overflow-hidden"
				style="grid-template-columns: {timeOpen ? '1fr' : '0fr'}; opacity: {timeOpen
					? 1
					: 0}; transition: grid-template-columns {timeMs}ms {EASE_OUT_CSS}, opacity {timeMs}ms {EASE_OUT_CSS};"
			>
				<span
					class="inline-flex min-w-0 items-baseline overflow-hidden text-foreground"
				>
					<DigitSwap value={time} direction="down" />{after}
				</span>
			</span>
		{/if}
	</span>

	{#if phase === 'cooling'}
		<span id={descriptionId} class="sr-only">
			{t('wait', { time })}
		</span>
	{/if}
</button>
<!-- Speaks when the button wakes up and when a code is sent, never on each second. -->
<span aria-live="polite" class="sr-only">
	{announcement}
</span>

<style>
	.resend-spin {
		animation: beui-resend-spin 0.8s linear infinite;
	}
	@keyframes beui-resend-spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.resend-spin {
			animation: none;
		}
	}
</style>
