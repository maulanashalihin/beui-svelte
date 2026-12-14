<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const muteToggleMessages = {
		mute: 'Mute'
	};

	export type MuteToggleMessages = typeof muteToggleMessages;

	export interface MuteToggleProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'onchange'> {
		/** Whether sound is muted, for controlled use (`bind:muted`). Default: the `defaultMuted` value */
		muted?: boolean;
		/** Whether it starts muted when uncontrolled. Default: false */
		defaultMuted?: boolean;
		/** Called with the new muted state when the button is pressed. */
		onMutedChange?: (muted: boolean) => void;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<MuteToggleMessages>;
		/** Play a falling snap on mute and a rising one on unmute. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	const SPEAKER = 'M11 5L6 9H3v6h3l5 4V5z';
	const INNER = 'M15.5 8.5a5 5 0 0 1 0 7';
	const OUTER = 'M18.5 5.5a9.5 9.5 0 0 1 0 13';
	const SLASH = 'M3 3l18 18';
	// One wave waits for the next, so sound reads as draining into the speaker
	// (outer first) or spreading out of it (inner first).
	const STAGGER_MS = 70;
	// The slash cuts once the waves have gone, and lifts before they return.
	const CUT_DELAY_MS = 120;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { toggleOffSound, toggleOnSound } from '../../sounds/toggle';
	import { cn } from '../../utils';

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);

	let {
		defaultMuted = false,
		muted = $bindable(untrack(() => defaultMuted)),
		onMutedChange,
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
	}: MuteToggleProps = $props();

	const t = useMessages('MuteToggle', muteToggleMessages, () => labels);
	const reduce = useReducedMotion();
	const playMute = useSound(toggleOffSound, { enabled: () => sound });
	const playUnmute = useSound(toggleOnSound, { enabled: () => sound });
	const mask = `mute-gap-${Math.random().toString(36).slice(2, 10)}`;

	// Waves fold back into the speaker quickly; they spring back out. A plain
	// tween stands in for the press spring on the way back out.
	const innerScale = new Tween(muted && !reduce.current ? 0.3 : 1, {
		duration: 160,
		easing: easeIn
	});
	const innerOpacity = new Tween(muted ? 0 : 1, { duration: 160, easing: easeIn });
	const outerScale = new Tween(muted && !reduce.current ? 0.3 : 1, {
		duration: 160,
		easing: easeIn
	});
	const outerOpacity = new Tween(muted ? 0 : 1, { duration: 160, easing: easeIn });
	const slashP = new Tween(muted ? 1 : 0, { duration: 220, easing: easeOut });

	$effect(() => {
		const isMuted = muted;
		const isReduce = reduce.current;
		const innerStep = isMuted ? 1 : 0;
		const outerStep = isMuted ? 0 : 1;
		if (isReduce) {
			void innerScale.set(1, { duration: 0 });
			void outerScale.set(1, { duration: 0 });
			void innerOpacity.set(isMuted ? 0 : 1, { duration: 0 });
			void outerOpacity.set(isMuted ? 0 : 1, { duration: 0 });
			void slashP.set(isMuted ? 1 : 0, { duration: 0 });
			return;
		}
		if (isMuted) {
			// Waves shrink toward the speaker, so they read as going back into it.
			void innerScale.set(0.3, {
				duration: 160,
				easing: easeIn,
				delay: innerStep * STAGGER_MS
			});
			void innerOpacity.set(0, {
				duration: 160,
				easing: easeIn,
				delay: innerStep * STAGGER_MS
			});
			void outerScale.set(0.3, {
				duration: 160,
				easing: easeIn,
				delay: outerStep * STAGGER_MS
			});
			void outerOpacity.set(0, {
				duration: 160,
				easing: easeIn,
				delay: outerStep * STAGGER_MS
			});
			void slashP.set(1, {
				duration: 220,
				easing: easeOut,
				delay: CUT_DELAY_MS
			});
		} else {
			void innerScale.set(1, {
				duration: 350,
				easing: easeOut,
				delay: CUT_DELAY_MS + innerStep * STAGGER_MS
			});
			void innerOpacity.set(1, {
				duration: 160,
				easing: easeOut,
				delay: CUT_DELAY_MS + innerStep * STAGGER_MS
			});
			void outerScale.set(1, {
				duration: 350,
				easing: easeOut,
				delay: CUT_DELAY_MS + outerStep * STAGGER_MS
			});
			void outerOpacity.set(1, {
				duration: 160,
				easing: easeOut,
				delay: CUT_DELAY_MS + outerStep * STAGGER_MS
			});
			void slashP.set(0, { duration: 160, easing: easeIn });
		}
	});

	// Recoils when the sound is cut; pumps when it comes back.
	let speakerAnim = $state<'recoil' | 'pump' | null>(null);
	let prevMuted = untrack(() => muted);
	let pulse = $state(0);
	$effect(() => {
		const isMuted = muted;
		if (isMuted === prevMuted) return;
		const wasMuted = prevMuted;
		prevMuted = isMuted;
		if (reduce.current) return;
		// Each unmute, from a click or a controlled change, sends one pulse.
		speakerAnim = isMuted ? 'recoil' : 'pump';
		if (!isMuted && wasMuted) pulse++;
	});

	// Press feedback.
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current && !disabled ? 0.92 : 1;
	});
</script>

<button
	bind:this={element}
	type="button"
	{disabled}
	aria-pressed={muted}
	aria-label={t('mute')}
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
		const next = !muted;
		if (next) playMute();
		else playUnmute();
		muted = next;
		onMutedChange?.(next);
	}}
	class={cn(
		'inline-flex size-10 items-center justify-center rounded-full border border-border transition-colors duration-200',
		'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		muted ? 'text-muted-foreground' : 'text-foreground',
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
		class="size-5 overflow-visible"
	>
		<defs>
			<!-- The slash cuts a gap through the speaker as it draws. -->
			<mask id={mask} maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
				<rect x="-4" y="-4" width="32" height="32" fill="white" stroke="none" />
				<path
					d={SLASH}
					stroke="black"
					stroke-width="5.5"
					pathLength="1"
					style="stroke-dasharray: 1; stroke-dashoffset: {1 - slashP.current};"
				/>
			</mask>
		</defs>
		<g mask="url(#{mask})">
			<!-- Recoils when the sound is cut; pumps when it comes back. -->
			<path
				d={SPEAKER}
				class:mute-recoil={speakerAnim === 'recoil'}
				class:mute-pump={speakerAnim === 'pump'}
				style="transform-box: fill-box; transform-origin: 100% 50%;"
				onanimationend={() => (speakerAnim = null)}
			/>
			<path
				d={INNER}
				pathLength="1"
				style="transform-box: fill-box; transform-origin: 0% 50%; transform: scale({innerScale.current}); opacity: {innerOpacity.current};"
			/>
			<path
				d={OUTER}
				pathLength="1"
				style="transform-box: fill-box; transform-origin: 0% 50%; transform: scale({outerScale.current}); opacity: {outerOpacity.current};"
			/>
			<!-- One pulse travels past the outer wave and fades. -->
			{#if pulse > 0 && !muted && !reduce.current}
				{#key pulse}
					<path
						d={OUTER}
						class="mute-ripple"
						style="transform-box: fill-box; transform-origin: 0% 50%;"
					/>
				{/key}
			{/if}
		</g>
		<path
			d={SLASH}
			pathLength="1"
			style="stroke-dasharray: 1; stroke-dashoffset: {1 - slashP.current};"
		/>
	</svg>
</button>

<style>
	.mute-recoil {
		animation: beui-mute-recoil 0.3s cubic-bezier(0.16, 1, 0.3, 1);
	}
	@keyframes beui-mute-recoil {
		0% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(-1.5px);
		}
		100% {
			transform: translateX(0);
		}
	}
	.mute-pump {
		animation: beui-mute-pump 0.34s cubic-bezier(0.16, 1, 0.3, 1) 0.12s;
	}
	@keyframes beui-mute-pump {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}
	.mute-ripple {
		animation: beui-mute-ripple 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both;
	}
	@keyframes beui-mute-ripple {
		0% {
			transform: translateX(0) scale(1);
			opacity: 0;
		}
		50% {
			opacity: 0.5;
		}
		100% {
			transform: translateX(4px) scale(1.18);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mute-recoil,
		.mute-pump,
		.mute-ripple {
			animation: none;
		}
	}
</style>
