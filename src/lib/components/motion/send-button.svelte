<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const sendButtonMessages = {
		send: 'Send',
		sending: 'Sending',
		sent: 'Sent'
	};

	export type SendButtonMessages = typeof sendButtonMessages;

	type Phase = 'idle' | 'sending' | 'sent';

	export interface SendButtonProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'onchange'> {
		/** Runs the send. Return a promise to keep Sending up until it settles. */
		onSend?: () => unknown;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<SendButtonMessages>;
		/** Play a swish as the plane leaves and a success chime once sent. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// Sending shows at least this long, so the flight always reads.
	const SENDING_MS = 1000;
	const SENT_MS = 1800;
	const DOTS = [0, 1, 2];
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { navigateSound } from '../../sounds/navigate';
	import { successSound } from '../../sounds/success';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);
	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

	type Layer = {
		kind: Phase;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		onSend,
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
	}: SendButtonProps = $props();

	const t = useMessages('SendButton', sendButtonMessages, () => labels);
	const playSend = useSound(navigateSound, { enabled: () => sound });
	const playSent = useSound(successSound, { enabled: () => sound });
	const reduce = useReducedMotion();

	let phase = $state<Phase>('idle');
	// Counts sends, so each one replays the contrail.
	let flights = $state(0);

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	// Icon layers: the plane launches out over 550ms while the dots fade in
	// behind it; the check pops in for Sent, then the plane flies back in
	// from the bottom left, as if it had looped around.
	let layers = $state<Layer[]>([]);
	let started = false;
	$effect(() => {
		const current = phase;
		untrack(() => {
			if (layers.some((l) => l.kind === current && !l.exiting)) {
				started = true;
				return;
			}
			const opts = current === 'sent' ? pressOpts : swapOpts;
			const layer: Layer = {
				kind: current,
				progress: new Spring(started && !reduce.current ? 0 : 1, opts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, {
						duration: old.kind === 'idle' && !reduce.current ? 550 : 140,
						easing: easeOut
					});
					old.exit.target = 1;
					setTimeout(
						() => {
							layers = layers.filter((l) => l !== old);
						},
						old.kind === 'idle' && !reduce.current ? 575 : 165
					);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (reduce.current) {
				layer.progress.set(1, { instant: true });
			} else if (current === 'sending') {
				// Waits for the plane to clear the pill.
				setTimeout(() => {
					layer.progress.target = 1;
				}, 320);
			} else {
				layer.progress.target = 1;
			}
		});
	});

	// A short wind-up back and down, then away, accelerating like a throw.
	function launchTransform(q: number): string {
		let x: number, y: number, r: number, o: number;
		if (q < 0.22) {
			const e = easeOut(q / 0.22);
			x = lerp(0, -2, e);
			y = lerp(0, 2, e);
			r = lerp(0, -12, e);
			o = 1;
		} else {
			const e = easeIn((q - 0.22) / 0.78);
			x = lerp(-2, 30, e);
			y = lerp(2, -30, e);
			r = lerp(-12, 0, e);
			o = 1 - e;
		}
		return `transform: translate(${x}px, ${y}px) rotate(${r}deg); opacity: ${o};`;
	}

	function layerStyle(layer: Layer): string {
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			if (layer.kind === 'idle') {
				return reduce.current ? `opacity: ${1 - q};` : launchTransform(q);
			}
			if (layer.kind === 'sent') {
				return `opacity: ${1 - q}; transform: scale(${1 - 0.4 * q});`;
			}
			return `opacity: ${1 - q};`;
		}
		const p = layer.progress.current;
		if (reduce.current) return `opacity: ${p};`;
		if (layer.kind === 'idle') {
			return `opacity: ${p}; transform: translate(${-18 * (1 - p)}px, ${18 * (1 - p)}px);`;
		}
		if (layer.kind === 'sent') {
			return `opacity: ${p}; transform: scale(${0.5 + 0.5 * p});`;
		}
		return `opacity: ${p};`;
	}

	// Sent holds, then the plane comes back.
	$effect(() => {
		if (phase !== 'sent') return;
		const id = setTimeout(() => (phase = 'idle'), SENT_MS);
		return () => clearTimeout(id);
	});

	async function send() {
		phase = 'sending';
		flights++;
		const startedAt = Date.now();
		try {
			await onSend?.();
		} catch {
			phase = 'idle';
			return;
		}
		const wait = Math.max(0, SENDING_MS - (Date.now() - startedAt));
		setTimeout(() => {
			playSent();
			phase = 'sent';
		}, wait);
	}

	// Press feedback while idle.
	const pressScale = new Spring(1, pressOpts);
	let pressed = $state(false);
	$effect(() => {
		pressScale.target =
			pressed && !reduce.current && phase === 'idle' && !disabled ? 0.95 : 1;
	});

	const label = $derived(phase === 'idle' ? t('send') : t(phase));
</script>

<button
	bind:this={element}
	type="button"
	{disabled}
	aria-busy={phase === 'sending' || undefined}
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
		if (event.defaultPrevented || phase !== 'idle') return;
		playSend();
		void send();
	}}
	class={cn(
		// The pill clips the plane, so it leaves and returns through the edge.
		'relative inline-flex h-9 items-center overflow-hidden rounded-full border pr-2.5 pl-3 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		phase === 'sent'
			? 'border-primary/30 bg-primary/10 text-primary'
			: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
		className
	)}
	style="transform: scale({pressScale.current});"
	{...rest}
>
	<span class="relative inline-flex size-4 shrink-0">
		<!-- The contrail, from the plane's tail up and out of the pill. -->
		{#if flights > 0 && !reduce.current}
			{#key flights}
				<svg
					viewBox="0 0 40 40"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					aria-hidden="true"
					class="pointer-events-none absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 overflow-visible"
				>
					<path d="M14 26 Q 22 22 40 4" pathLength="1" class="send-trail" />
				</svg>
			{/key}
		{/if}
		{#each layers as layer (layer)}
			{#if layer.kind === 'idle'}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					class="absolute inset-0 size-4"
					style={layerStyle(layer)}
				>
					<path d="M21 3L10.5 13.5" />
					<path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
				</svg>
			{:else if layer.kind === 'sending'}
				<span
					aria-hidden="true"
					class="absolute inset-0 flex items-center justify-center gap-[2px]"
					style={layerStyle(layer)}
				>
					{#each DOTS as dot (dot)}
						<span
							class="size-[3px] rounded-full bg-current {reduce.current
								? ''
								: 'send-dot'}"
							style="animation-delay: {0.32 + dot * 0.12}s;"
						></span>
					{/each}
				</span>
			{:else}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					class="absolute inset-0 size-4"
					style={layerStyle(layer)}
				>
					<path
						d="M4.5 12.5l5 5L19.5 7"
						pathLength="1"
						class={reduce.current ? undefined : 'send-draw'}
					/>
				</svg>
			{/if}
		{/each}
	</span>
	<span class="px-1.5">
		<ActionSwapText value={label} text={label} animation="roll" />
	</span>
</button>

<style>
	.send-trail {
		stroke-dasharray: 1;
		animation: beui-send-trail 0.8s cubic-bezier(0.55, 0, 1, 0.45) 0.14s both;
	}
	@keyframes beui-send-trail {
		0% {
			stroke-dashoffset: 1;
			opacity: 0.5;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		50% {
			stroke-dashoffset: 0;
			opacity: 0.5;
			animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
		}
		100% {
			stroke-dashoffset: -1;
			opacity: 0;
		}
	}
	.send-dot {
		animation: beui-send-dot 0.7s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	@keyframes beui-send-dot {
		0% {
			transform: translateY(0);
		}
		42.86% {
			transform: translateY(-3px);
		}
		85.71% {
			transform: translateY(0);
		}
		100% {
			transform: translateY(0);
		}
	}
	.send-draw {
		stroke-dasharray: 1;
		animation: beui-send-draw 0.28s cubic-bezier(0.16, 1, 0.3, 1) 0.08s both;
	}
	@keyframes beui-send-draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.send-trail,
		.send-dot,
		.send-draw {
			animation: none;
		}
	}
</style>
