<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export const notificationBellMessages = {
		notifications: 'Notifications',
		unread: 'Notifications, {count} unread'
	};

	export type NotificationBellMessages = typeof notificationBellMessages;

	export interface NotificationBellProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'type'> {
		/** Unread count (`bind:count`). */
		count?: number;
		/** The initial unread count when uncontrolled. Default: 0 */
		defaultCount?: number;
		/** Called with 0 when the bell is pressed, and with any count you set. */
		onCountChange?: (count: number) => void;
		/** Counts above this show as "9+". Default: 9 */
		max?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<NotificationBellMessages>;
		/** Play a small bell when the count goes up and a tap when it is cleared. Off by default; a `SoundProvider` can mute it app-wide. Default: false */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { notifySound } from '../../sounds/notify';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	let {
		defaultCount = 0,
		count = $bindable(untrack(() => defaultCount)),
		onCountChange,
		max = 9,
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		onclick,
		...rest
	}: NotificationBellProps = $props();

	const t = useMessages('NotificationBell', notificationBellMessages, () => labels);
	const reduce = useReducedMotion();
	const playNotify = useSound(notifySound, { enabled: () => sound });
	const playClear = useSound(tapSound, { enabled: () => sound });

	// Press feedback.
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current ? 0.92 : 1;
	});

	// React to every change of count, whoever made it.
	let seen = untrack(() => count);
	let rings = $state(0);
	let bumps = $state(0);
	let nods = $state(0);
	$effect(() => {
		const current = count;
		if (current === seen) return;
		if (current > seen) {
			rings++;
			if (seen > 0) bumps++;
			playNotify();
		} else if (current === 0) {
			nods++;
		}
		seen = current;
	});

	// Badge presence: stays mounted through its shrink-back exit.
	let badgePresent = $state(untrack(() => count) > 0);
	let badgeExiting = $state(false);
	$effect(() => {
		if (count > 0) {
			badgePresent = true;
			badgeExiting = false;
			return;
		}
		if (!badgePresent) return;
		badgeExiting = true;
		const timer = setTimeout(() => {
			badgePresent = false;
			badgeExiting = false;
		}, 190);
		return () => clearTimeout(timer);
	});

	const shown = $derived(count > max ? `${max}+` : String(count));

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented || count === 0) return;
		playClear();
		count = 0;
		onCountChange?.(0);
	}
</script>

<button
	bind:this={element}
	type="button"
	aria-label={count > 0 ? t('unread', { count }) : t('notifications')}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	onclick={handleClick}
	class={cn(
		'relative inline-flex size-10 items-center justify-center rounded-full border border-border text-foreground transition-colors',
		'hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<svg
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		class="size-5 overflow-visible"
	>
		<!-- The bell hangs from the middle of its top edge, so it swings from there.
		     Nod (outer) and swing (inner) compose: a clear nods, a new one rings. -->
		{#key nods}
			<g
				class="bell-nod"
				class:bell-nod-run={nods > 0 && !reduce.current}
				style="transform-box: fill-box; transform-origin: 50% 0;"
			>
				{#key rings}
					<g
						class="bell-swing"
						class:bell-swing-run={rings > 0 && !reduce.current}
						style="transform-box: fill-box; transform-origin: 50% 0;"
					>
						<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
						<path
							class="bell-clapper"
							class:bell-clapper-run={rings > 0 && !reduce.current}
							d="M10.3 21a1.94 1.94 0 0 0 3.4 0"
						/>
					</g>
				{/key}
			</g>
		{/key}
		<!-- Ring waves, one each side, pulsing out as it swings. -->
		{#if rings > 0 && !reduce.current}
			{#key rings}
				<g>
					<path
						class="bell-wave-l"
						d="M3.5 3.5A9 9 0 0 0 1.5 9"
						pathLength="1"
					/>
					<path
						class="bell-wave-r"
						d="M20.5 3.5A9 9 0 0 1 22.5 9"
						pathLength="1"
					/>
				</g>
			{/key}
		{/if}
	</svg>

	{#if badgePresent}
		<span
			aria-hidden="true"
			class={cn(
				'absolute -top-0.5 -right-0.5 origin-bottom-left will-change-[opacity,transform]',
				badgeExiting
					? reduce.current
						? 'bell-badge-out-fade'
						: 'bell-badge-out'
					: reduce.current
						? ''
						: 'bell-badge-in'
			)}
		>
			{#key bumps}
				<span
					class={cn(
						'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] leading-none font-medium text-white tabular-nums ring-2 ring-background',
						bumps > 0 && !reduce.current && 'bell-bump'
					)}
				>
					<DigitSwap value={shown} direction="up" />
				</span>
			{/key}
		</span>
	{/if}
</button>

<style>
	/* A bell's swing: wide at first, each pass a little smaller, settling at rest. */
	.bell-swing-run {
		animation: beui-bell-swing 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-swing {
		0% {
			transform: rotate(0deg);
		}
		16.667% {
			transform: rotate(18deg);
		}
		33.333% {
			transform: rotate(-14deg);
		}
		50% {
			transform: rotate(10deg);
		}
		66.667% {
			transform: rotate(-6deg);
		}
		83.333% {
			transform: rotate(3deg);
		}
		100% {
			transform: rotate(0deg);
		}
	}
	/* The clapper lags the bell, so it swings the other way. */
	.bell-clapper-run {
		animation: beui-bell-clapper 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-clapper {
		0% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-2.5px);
		}
		40% {
			transform: translateX(2.2px);
		}
		60% {
			transform: translateX(-1.4px);
		}
		80% {
			transform: translateX(0.8px);
		}
		100% {
			transform: translateX(0);
		}
	}
	/* Reading them: a small nod, as if the bell were acknowledged. */
	.bell-nod-run {
		animation: beui-bell-nod 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-nod {
		0% {
			transform: rotate(0deg);
		}
		33.333% {
			transform: rotate(-7deg);
		}
		66.667% {
			transform: rotate(3deg);
		}
		100% {
			transform: rotate(0deg);
		}
	}
	/* Ring waves pulse out on both sides as it swings. */
	.bell-wave-l {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
		animation:
			beui-bell-wave-dash 0.3s cubic-bezier(0.16, 1, 0.3, 1) both,
			beui-bell-wave-l 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.bell-wave-r {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
		animation:
			beui-bell-wave-dash 0.3s cubic-bezier(0.16, 1, 0.3, 1) both,
			beui-bell-wave-r 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-wave-dash {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes beui-bell-wave-l {
		0% {
			opacity: 0;
			transform: translateX(0);
		}
		35% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateX(-1.5px);
		}
	}
	@keyframes beui-bell-wave-r {
		0% {
			opacity: 0;
			transform: translateX(0);
		}
		35% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateX(1.5px);
		}
	}
	/* The badge pops out of the bell's shoulder, and shrinks back into it when read. */
	.bell-badge-in {
		animation: beui-bell-badge-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-badge-in {
		from {
			transform: translate(-6px, 6px) scale(0);
			opacity: 0;
		}
		to {
			transform: translate(0, 0) scale(1);
			opacity: 1;
		}
	}
	.bell-badge-out {
		animation: beui-bell-badge-out 0.18s cubic-bezier(0.55, 0, 1, 0.45) both;
	}
	@keyframes beui-bell-badge-out {
		from {
			transform: translate(0, 0) scale(1);
			opacity: 1;
		}
		to {
			transform: translate(-6px, 6px) scale(0);
			opacity: 0;
		}
	}
	.bell-badge-out-fade {
		animation: beui-bell-badge-out-fade 0.18s cubic-bezier(0.55, 0, 1, 0.45) both;
	}
	@keyframes beui-bell-badge-out-fade {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	/* A later notification bumps the badge that is already there. */
	.bell-bump {
		animation: beui-bell-bump 0.32s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-bell-bump {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.25);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bell-swing-run,
		.bell-clapper-run,
		.bell-nod-run,
		.bell-wave-l,
		.bell-wave-r,
		.bell-badge-in,
		.bell-badge-out,
		.bell-bump {
			animation: none;
		}
	}
</style>
