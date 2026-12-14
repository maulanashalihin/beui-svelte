<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const lockToggleMessages = {
		lock: 'Lock',
		locked: 'Locked',
		unlocked: 'Unlocked'
	};

	export type LockToggleMessages = typeof lockToggleMessages;

	export interface LockToggleProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'onchange'> {
		/** Whether the padlock is locked, for controlled use (`bind:locked`). Default: the `defaultLocked` value */
		locked?: boolean;
		/** Whether it starts locked when uncontrolled. Default: true */
		defaultLocked?: boolean;
		/** Called with the next state when the padlock is toggled. */
		onLockedChange?: (locked: boolean) => void;
		/** Show Locked / Unlocked next to the padlock. Default: true */
		showLabel?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<LockToggleMessages>;
		/** Play a low press on lock and a light tap on unlock. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// How far the shackle lifts clear of the body, how far it swings open on
	// its right leg, and how far it overshoots when it drops home.
	const LIFT = -3.5;
	const SWING = -34;
	const SEAT = 1;
	// The body fills once the shackle has seated, and the key turns after.
	const FILL_DELAY_MS = 300;
	const TWIST_DELAY_MS = 340;

	/** Piecewise-linear keyframe lookup over normalised segment times. */
	function keyframed(p: number, stops: readonly number[], times: readonly number[]): number {
		const t = Math.min(1, Math.max(0, p));
		for (let i = 1; i < times.length; i++) {
			if (t <= times[i]) {
				const local = (t - times[i - 1]) / (times[i] - times[i - 1]);
				return stops[i - 1] + (stops[i] - stops[i - 1]) * local;
			}
		}
		return stops[stops.length - 1];
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { pressSound } from '../../sounds/press';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

	let {
		defaultLocked = true,
		locked = $bindable(untrack(() => defaultLocked)),
		onLockedChange,
		showLabel = true,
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
	}: LockToggleProps = $props();

	const t = useMessages('LockToggle', lockToggleMessages, () => labels);
	const reduce = useReducedMotion();
	const playLock = useSound(pressSound, { enabled: () => sound });
	const playUnlock = useSound(tapSound, { enabled: () => sound });
	const mask = `lock-keyhole-${Math.random().toString(36).slice(2, 10)}`;

	// Locking: swing back over the body, drop in past home, settle.
	// Unlocking: a short press down, pop up, then swing open.
	const CLOSE_TIMES = [0, 0.42, 0.7, 1] as const;
	const OPEN_TIMES = [0, 0.14, 0.42, 1] as const;
	const startsLocked = untrack(() => locked);

	const shackleP = new Tween(1, { duration: 500, easing: easeOut });
	const bodyP = new Tween(1, { duration: 500, easing: easeOut });
	const twistP = new Tween(1, { duration: 340, easing: easeInOut });
	const fillP = new Tween(startsLocked ? 1 : 0, { duration: 200, easing: easeOut });

	$effect(() => {
		const isLocked = locked;
		// Skip the mount pass: every tween already sits at its resting pose.
		if (isLocked === untrack(() => prevLocked)) return;
		prevLocked = isLocked;
		if (reduce.current) {
			void shackleP.set(1, { duration: 0 });
			void bodyP.set(1, { duration: 0 });
			void twistP.set(1, { duration: 0 });
			void fillP.set(isLocked ? 1 : 0, { duration: 200, easing: easeOut });
			return;
		}
		// Restart each keyframed run from its first stop.
		void shackleP.set(0, { duration: 0 });
		void bodyP.set(0, { duration: 0 });
		void twistP.set(0, { duration: 0 });
		void shackleP.set(1, {
			duration: isLocked ? 500 : 460,
			easing: easeOut
		});
		// The body knocks down as the shackle seats.
		void bodyP.set(1, { duration: isLocked ? 500 : 0, easing: easeOut });
		// The key turns a quarter and back: clockwise to lock, back to open.
		void twistP.set(1, {
			duration: 340,
			easing: easeInOut,
			delay: isLocked ? TWIST_DELAY_MS : 0
		});
		void fillP.set(isLocked ? 1 : 0, {
			duration: 200,
			easing: easeOut,
			delay: isLocked ? FILL_DELAY_MS : 0
		});
	});
	let prevLocked = startsLocked;

	const shackleY = $derived.by(() => {
		if (reduce.current) return 0;
		const stops = locked ? [LIFT, LIFT, SEAT, 0] : [0, 0.75, LIFT, LIFT];
		return keyframed(shackleP.current, stops, locked ? CLOSE_TIMES : OPEN_TIMES);
	});
	const shackleRotate = $derived.by(() => {
		if (reduce.current) return locked ? 0 : SWING;
		const stops = locked ? [SWING, 0, 0, 0] : [0, 0, 0, SWING];
		return keyframed(shackleP.current, stops, locked ? CLOSE_TIMES : OPEN_TIMES);
	});
	const bodyY = $derived.by(() => {
		if (reduce.current || !locked) return 0;
		return keyframed(bodyP.current, [0, 0, 0.75, 0], [0, 0.62, 0.78, 1]);
	});
	// The key turns a quarter and back.
	const twistRotate = $derived.by(() => {
		if (reduce.current) return 0;
		return keyframed(twistP.current, [0, locked ? 90 : -90, 0], [0, 0.5, 1]);
	});
	const fill = $derived(fillP.current);

	// Press feedback.
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current && !disabled ? 0.95 : 1;
	});

	// Origins are fractions of each shape's own box. The keyhole spans
	// y 13.75 to 17.75 and turns about its round head at 15.25.
	const keyholeOrigin =
		'transform-box: fill-box; transform-origin: 50% 37.5%;';
</script>

{#snippet keyhole()}
	<circle cx="12" cy="15.25" r="1.5" stroke="none" />
	<path d="M12 15.25v2.5" stroke-width="1.6" />
{/snippet}

<button
	bind:this={element}
	type="button"
	{disabled}
	aria-pressed={locked}
	aria-label={t('lock')}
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
		if (event.defaultPrevented) return;
		const next = !locked;
		if (next) playLock();
		else playUnlock();
		locked = next;
		onLockedChange?.(next);
	}}
	class={cn(
		'inline-flex h-9 items-center rounded-full border text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		showLabel ? 'pr-2 pl-2.5' : 'w-9 justify-center',
		locked
			? 'border-primary/30 bg-primary/10 text-primary'
			: 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground',
		className
	)}
	style="transform: scale({pressScale.current});"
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
		class="size-4 shrink-0 overflow-visible"
	>
		<defs>
			<!-- The keyhole, cut out of the solid body, turning with the key. -->
			<mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
				<rect width="24" height="24" fill="white" stroke="none" />
				<g
					fill="black"
					stroke="black"
					style="{keyholeOrigin} transform: rotate({twistRotate}deg);"
				>
					{@render keyhole()}
				</g>
			</mask>
		</defs>
		<path
			d="M8 11V7a4 4 0 0 1 8 0v4"
			style="transform-box: fill-box; transform-origin: 100% 100%; transform: translateY({shackleY}px) rotate({shackleRotate}deg);"
		/>
		<g style="transform: translateY({bodyY}px);">
			<rect
				x="4.5"
				y="11"
				width="15"
				height="10"
				rx="2"
				fill="currentColor"
				stroke="none"
				mask="url(#{mask})"
				style="fill-opacity: {fill};"
			/>
			<rect x="4.5" y="11" width="15" height="10" rx="2" />
			<!-- The keyhole drawn in ink while the body is open. -->
			<g
				fill="currentColor"
				stroke="currentColor"
				style="{keyholeOrigin} transform: rotate({twistRotate}deg); opacity: {1 - fill};"
			>
				{@render keyhole()}
			</g>
		</g>
	</svg>
	{#if showLabel}
		<!-- The button's name stays "Lock"; the state is aria-pressed. -->
		<span aria-hidden="true" class="px-1.5">
			<ActionSwapText
				value={locked ? t('locked') : t('unlocked')}
				text={locked ? t('locked') : t('unlocked')}
				animation="roll"
			/>
		</span>
	{/if}
</button>
