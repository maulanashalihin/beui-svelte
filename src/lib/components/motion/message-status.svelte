<script lang="ts" module>
	export const messageStatusMessages = {
		sending: 'Sending',
		sent: 'Sent',
		delivered: 'Delivered',
		read: 'Read'
	};

	export type MessageStatusMessages = typeof messageStatusMessages;

	export type MessageStatusValue = 'sending' | 'sent' | 'delivered' | 'read';

	export interface MessageStatusProps {
		/** Delivery stage. Moving forward animates the badges to the next state. */
		status: MessageStatusValue;
		/** Show the status as a word next to the badges. Default: false */
		showLabel?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<MessageStatusMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Badge geometry, in px: two 20px badges overlap by half when delivered.
	const BADGE = 20;
	const WIDTH = 30;
	const CENTER = (WIDTH - BADGE) / 2;
	const FRONT = WIDTH - BADGE;
	const CHECK = 'M6.4 10.3l2.4 2.4 4.8-5';
	// Ring circumference for r=8.
	const CIRC = 2 * Math.PI * 8;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import TextMorph from './text-morph.svelte';

	let {
		status,
		showLabel = false,
		labels,
		class: className
	}: MessageStatusProps = $props();

	const t = useMessages('MessageStatus', messageStatusMessages, () => labels);
	const reduce = useReducedMotion();

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);
	const springOpts = (s: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: s.stiffness / s.mass,
		damping: s.damping / s.mass
	});

	type BadgeMotion = {
		ring: Tween<number>;
		discScale: Spring<number>;
		discOpacity: Tween<number>;
		check: Tween<number>;
		trackOpacity: Tween<number>;
	};

	const sendingNow = untrack(() => status === 'sending');

	// Front badge carries the progress ring and fills once sent.
	const front: BadgeMotion = {
		ring: new Tween(sendingNow ? 0 : 1, { duration: 160, easing: easeOut }),
		discScale: new Spring(sendingNow ? 0 : 1, springOpts(SPRING_PRESS)),
		discOpacity: new Tween(sendingNow ? 0 : 1, { duration: 160, easing: easeOut }),
		check: new Tween(sendingNow ? 0 : 1, { duration: 240, easing: easeOut }),
		trackOpacity: new Tween(sendingNow ? 0.25 : 0, { duration: 160, easing: easeOut })
	};
	// Back badge is always filled; its wrapper animation shows and hides it.
	const back: BadgeMotion = {
		ring: new Tween(1, { duration: 160, easing: easeOut }),
		discScale: new Spring(1, springOpts(SPRING_PRESS)),
		discOpacity: new Tween(1, { duration: 160, easing: easeOut }),
		check: new Tween(1, { duration: 240, easing: easeOut }),
		trackOpacity: new Tween(0, { duration: 160, easing: easeOut })
	};

	const sending = $derived(status === 'sending');
	const read = $derived(status === 'read');
	const double = $derived(status === 'delivered' || read);

	const initialDouble = untrack(() => status === 'delivered' || status === 'read');
	// Front badge position: centred alone, moves aside for the second.
	const frontX = new Spring(initialDouble ? FRONT : CENTER, springOpts(SPRING_SWAP));
	$effect(() => {
		if (reduce.current) {
			frontX.set(double ? FRONT : CENTER, { instant: true });
		} else {
			frontX.target = double ? FRONT : CENTER;
		}
	});

	// Back badge position/scale/opacity.
	const backX = new Spring(initialDouble ? 0 : CENTER, springOpts(SPRING_SWAP));
	const backScale = new Spring(initialDouble ? 1 : 0.6, springOpts(SPRING_SWAP));
	const backOpacity = new Tween(initialDouble ? 1 : 0, { duration: 160, easing: easeOut });
	$effect(() => {
		if (double) {
			if (reduce.current) {
				backX.set(0, { instant: true });
				backScale.set(1, { instant: true });
			} else {
				backX.target = 0;
				backScale.target = 1;
			}
			backOpacity.set(1, {
				duration: reduce.current ? 0 : 160,
				easing: easeOut
			});
		} else {
			if (reduce.current) {
				backX.set(0, { instant: true });
				backScale.set(1, { instant: true });
			} else {
				backX.target = CENTER;
				backScale.target = 0.6;
			}
			backOpacity.set(0, { duration: reduce.current ? 0 : 120, easing: easeIn });
		}
	});

	// While sending the ring creeps toward full (progress 0.85 over 2.4s) and
	// never quite gets there; on send it closes, then the badge fills and the
	// check draws. Each new send restarts the ring from empty.
	let wasSending = sendingNow;
	$effect(() => {
		const isSending = sending;
		const isReduce = reduce.current;
		if (isSending) {
			if (!wasSending) front.ring.set(0, { duration: 0 });
			front.ring.set(0.85, {
				duration: isReduce ? 0 : 2400,
				easing: easeOut
			});
		} else {
			front.ring.set(1, { duration: isReduce ? 0 : 180, easing: easeOut });
		}
		wasSending = isSending;
	});

	// Front filled disc + check.
	let fillTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const filled = !sending;
		const isReduce = reduce.current;
		clearTimeout(fillTimer);
		if (filled) {
			if (isReduce) {
				front.discScale.set(1, { instant: true });
				front.discOpacity.set(1, { duration: 0 });
				front.check.set(1, { duration: 0 });
			} else {
				fillTimer = setTimeout(() => {
					front.discScale.target = 1;
				}, 140);
				front.discOpacity.set(1, { duration: 160, delay: 140, easing: easeOut });
				front.check.set(1, { duration: 240, delay: 240, easing: easeOut });
			}
		} else {
			front.discScale.target = 0;
			front.discOpacity.set(0, { duration: 120, easing: easeIn });
			front.check.set(0, { duration: isReduce ? 0 : 120, easing: easeIn });
		}
		return () => clearTimeout(fillTimer);
	});

	$effect(() => {
		front.trackOpacity.set(sending ? 0.25 : 0, {
			duration: reduce.current ? 0 : 160,
			easing: easeOut
		});
	});
</script>

{#snippet badge(m: BadgeMotion, opts: { ring: boolean; delay: number })}
	<svg
		viewBox="0 0 20 20"
		fill="none"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		class={cn(
			'ms-pop size-5 overflow-visible transition-colors duration-300',
			read ? 'text-primary' : 'text-muted-foreground'
		)}
		style="transition-delay: {read ? `${opts.delay}s` : '0s'}; {read && !reduce.current
			? `animation-delay: ${opts.delay}s;`
			: ''}"
		class:ms-pop-run={read && !reduce.current}
	>
		{#if opts.ring}
			<circle
				cx="10"
				cy="10"
				r="8"
				stroke="currentColor"
				style="opacity: {m.trackOpacity.current};"
			/>
			<circle
				cx="10"
				cy="10"
				r="8"
				stroke="currentColor"
				transform="rotate(-90 10 10)"
				style="stroke-dasharray: {CIRC}; stroke-dashoffset: {CIRC *
					(1 - m.ring.current)};"
			/>
		{/if}
		<g
			style="transform-box: fill-box; transform-origin: center; transform: scale({m
				.discScale.current}); opacity: {m.discOpacity.current};"
		>
			<!-- A halo in the page colour, so overlapping badges read as a stack. -->
			<circle cx="10" cy="10" r="11.5" class="fill-background" />
			<circle cx="10" cy="10" r="9.5" fill="currentColor" />
			<path
				d={CHECK}
				class="stroke-background"
				pathLength="100"
				style="stroke-dasharray: 100; stroke-dashoffset: {100 * (1 - m.check.current)};"
			/>
		</g>
	</svg>
{/snippet}

{#snippet icon()}
	<span
		aria-hidden="true"
		class="relative inline-flex h-5 shrink-0"
		style="width: {WIDTH}px;"
	>
		<!-- The back badge: tucked behind the front one until delivered. -->
		<span
			class="absolute top-0 left-0 will-change-[opacity,transform]"
			style="transform: translateX({backX.current}px) scale({backScale.current}); opacity: {backOpacity.current};"
		>
			{@render badge(back, { ring: false, delay: 0 })}
		</span>
		<!-- The front badge: centred alone, moves aside for the second. -->
		<span
			class="absolute top-0 left-0 will-change-transform"
			style="transform: translateX({frontX.current}px);"
		>
			{@render badge(front, { ring: true, delay: 0.1 })}
		</span>
	</span>
{/snippet}

{#if showLabel}
	<span
		class={cn(
			'inline-flex items-center gap-1.5 text-sm transition-colors duration-300',
			read ? 'text-primary' : 'text-muted-foreground',
			className
		)}
	>
		{@render icon()}
		<TextMorph text={t(status)} />
	</span>
{:else}
	<span
		role="img"
		aria-label={t(status)}
		class={cn(
			'inline-flex items-center gap-1.5 text-sm transition-colors duration-300',
			read ? 'text-primary' : 'text-muted-foreground',
			className
		)}
	>
		{@render icon()}
	</span>
{/if}

<style>
	.ms-pop {
		transform-origin: center;
	}
	.ms-pop-run {
		animation: beui-ms-pop 0.34s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-ms-pop {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.16);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ms-pop-run {
			animation: none;
		}
	}
</style>
