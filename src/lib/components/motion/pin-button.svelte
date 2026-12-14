<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export const pinButtonMessages = {
		pin: 'Pin',
		pinned: 'Pinned',
		pinName: 'Pin {name}'
	};

	export type PinButtonMessages = typeof pinButtonMessages;

	export interface PinButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the item is pinned, for controlled use (`bind:pinned`). */
		pinned?: boolean;
		/** Whether it starts pinned when uncontrolled. Default: false */
		defaultPinned?: boolean;
		/** Called with the next state when the pin is toggled. */
		onPinnedChange?: (pinned: boolean) => void;
		/** Show Pin / Pinned next to the icon. Icon only, with a tooltip, when false. Default: true */
		showLabel?: boolean;
		/** What is being pinned, for the accessible name ("Pin {name}"). */
		name?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<PinButtonMessages>;
		/** Play a snap on pin and a soft lift on unpin. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// How high the pin lifts (px) and how far it leans (deg) before it drops,
	// and how high and far it pops when pulled out.
	const LIFT = -7;
	const LEAN = -22;
	const POP = -6;
	const POP_LEAN = 18;
	// The wind-up before the drop: quick, so the press still feels instant.
	const WIND_UP_MS = 120;
	// The drop lands on an underdamped spring so the pin bounces as it seats.
	// Tuned for a 7px fall; the shared springs are too damped to show it.
	const LAND = { stiffness: 640, damping: 12, mass: 0.6 } as const;
	// The shadow under the tip: small and faint while the pin is up, full as it
	// lands, then gone once it has seated.
	const SHADOW_UP_MS = 120;
	const SHADOW_LAND_MS = 140;
	const SHADOW_OUT_MS = 300;
	const SHADOW_OUT_DELAY_MS = 120;
	// Pulling out is one quicker pop and back, no bounce.
	const UNPIN_MS = 240;
	// The tip ring pulses once as the pin lands.
	const RING_MS = 400;
	const FILL_MS = 200;
	const DRAIN_MS = 120;
</script>

<script lang="ts">
	import { Pin } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { liftSound } from '../../sounds/lift';
	import { snapSound } from '../../sounds/snap';
	import { cn } from '../../utils';
	import TextMorph from './text-morph.svelte';
	import Tooltip from './tooltip/tooltip.svelte';

	let {
		defaultPinned = false,
		// Bindable value with a React-style default: initialized from
		// `defaultPinned`, and a `bind:pinned` consumer follows every toggle.
		pinned = $bindable(untrack(() => defaultPinned)),
		onPinnedChange,
		showLabel = true,
		name,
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
	}: PinButtonProps = $props();

	const t = useMessages('PinButton', pinButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const playPin = useSound(snapSound, { enabled: () => sound });
	const playUnpin = useSound(liftSound, { enabled: () => sound });

	const label = $derived(name ? t('pinName', { name }) : t('pin'));
	const labelText = $derived(pinned ? t('pinned') : t('pin'));

	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const landSpringOpts = {
		stiffness: LAND.stiffness / LAND.mass,
		damping: LAND.damping / LAND.mass
	};

	const scale = new Spring(1, pressSpringOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !disabled ? 0.95 : 1;
	});

	// Pin-head motion: tweens for the wind-up and the unpin pop, a fresh underdamped
	// spring for each landing drop (svelte/motion springs carry no mass, folded above).
	const headTweenY = new Tween(0, { duration: WIND_UP_MS, easing: easeOut });
	const headTweenRotate = new Tween(0, { duration: WIND_UP_MS, easing: easeOut });
	let headSpring = $state<{ y: Spring<number>; rotate: Spring<number> } | null>(null);
	let headMode = $state<'tween' | 'spring'>('tween');
	const shadowScale = new Tween(1, { duration: SHADOW_UP_MS, easing: easeOut });
	const shadowOpacity = new Tween(0, { duration: SHADOW_UP_MS, easing: easeOut });
	const ringScale = new Tween(0.4, { duration: RING_MS, easing: easeOut });
	const ringOpacity = new Tween(0, { duration: RING_MS, easing: easeOut });
	const fillOpacity = new Tween(untrack(() => (pinned ? 1 : 0)), {
		duration: FILL_MS,
		easing: easeOut
	});

	let pinRun = 0;

	function headY(): number {
		return headMode === 'spring' && headSpring ? headSpring.y.current : headTweenY.current;
	}
	function headRotate(): number {
		return headMode === 'spring' && headSpring
			? headSpring.rotate.current
			: headTweenRotate.current;
	}

	async function runPinAnimation(next: boolean) {
		const run = ++pinRun;
		const cancelled = () => run !== pinRun;
		if (reduce.current) {
			headMode = 'tween';
			headSpring = null;
			void headTweenY.set(0, { duration: 0 });
			void headTweenRotate.set(0, { duration: 0 });
			void shadowScale.set(1, { duration: 0 });
			void shadowOpacity.set(0, { duration: 0 });
			void ringScale.set(0.4, { duration: 0 });
			void ringOpacity.set(0, { duration: 0 });
			return;
		}
		if (next) {
			headMode = 'tween';
			headSpring = null;
			void ringOpacity.set(0, { duration: 0 });
			void ringScale.set(0.4, { duration: 0 });
			void shadowScale.set(0.5, { duration: SHADOW_UP_MS, easing: easeOut });
			void shadowOpacity.set(0.25, { duration: SHADOW_UP_MS, easing: easeOut });
			await Promise.all([
				headTweenY.set(LIFT, { duration: WIND_UP_MS, easing: easeOut }),
				headTweenRotate.set(LEAN, { duration: WIND_UP_MS, easing: easeOut })
			]);
			if (cancelled()) return;
			setTimeout(() => {
				if (cancelled()) return;
				void ringScale.set(2.6, { duration: RING_MS, easing: easeOut });
				// The ring starts at 0.9 opacity: jump it there, then fade out.
				void ringOpacity.set(0.9, { duration: 0 });
				void ringOpacity.set(0, { duration: RING_MS, easing: easeOut });
			}, 60);
			void (async () => {
				await Promise.all([
					shadowScale.set(1, { duration: SHADOW_LAND_MS, easing: easeOut }),
					shadowOpacity.set(0.6, { duration: SHADOW_LAND_MS, easing: easeOut })
				]);
				if (!cancelled())
					void shadowOpacity.set(0, {
						duration: SHADOW_OUT_MS,
						delay: SHADOW_OUT_DELAY_MS,
						easing: easeOut
					});
			})();
			if (cancelled()) return;
			const y = new Spring(LIFT, landSpringOpts);
			const rotate = new Spring(LEAN, landSpringOpts);
			headSpring = { y, rotate };
			headMode = 'spring';
			y.target = 0;
			rotate.target = 0;
		} else {
			headMode = 'tween';
			headSpring = null;
			void headTweenY.set(0, { duration: 0 });
			void headTweenRotate.set(0, { duration: 0 });
			void ringOpacity.set(0, { duration: 0 });
			// The shadow shrinks away as the pin yanks up, then is gone: it
			// flashes back to half strength as the yank begins.
			void shadowScale.set(1, { duration: 0 });
			void shadowOpacity.set(0.5, { duration: 0 });
			void shadowScale.set(0.4, { duration: UNPIN_MS, easing: easeOut });
			void shadowOpacity.set(0, { duration: UNPIN_MS, easing: easeOut });
			const upMs = UNPIN_MS * 0.4;
			const backMs = UNPIN_MS - upMs;
			await Promise.all([
				headTweenY.set(POP, { duration: upMs, easing: easeOut }),
				headTweenRotate.set(POP_LEAN, { duration: upMs, easing: easeOut })
			]);
			if (cancelled()) return;
			void headTweenY.set(0, { duration: backMs, easing: easeOut });
			void headTweenRotate.set(0, { duration: backMs, easing: easeOut });
		}
	}

	// Runs on every change of state, controlled or not, and never on mount.
	let previous = untrack(() => pinned);
	$effect(() => {
		void pinned;
		untrack(() => {
			if (previous === pinned) return;
			previous = pinned;
			void runPinAnimation(pinned);
		});
		return () => {
			pinRun++;
		};
	});

	// The head fills on pin (held back until the drop lands) and drains on unpin.
	$effect(() => {
		void pinned;
		untrack(() => {
			void fillOpacity.set(pinned ? 1 : 0, {
				duration: pinned ? FILL_MS : DRAIN_MS,
				delay: pinned && !reduce.current ? SHADOW_UP_MS : 0,
				easing: easeOut
			});
		});
	});

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented || disabled) return;
		const next = !pinned;
		if (next) playPin();
		else playUnpin();
		pinned = next;
		onPinnedChange?.(next);
	}
</script>

{#snippet pinTip()}
	{label}
{/snippet}

{#snippet pinButton()}
	<button
		bind:this={element}
		type="button"
		{disabled}
		aria-pressed={pinned}
		aria-label={label}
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
		onclick={handleClick}
		class={cn(
			'inline-flex h-8 items-center rounded-full border text-sm font-medium transition-colors duration-200',
			'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:pointer-events-none disabled:opacity-50',
			showLabel ? 'pr-2 pl-2.5' : 'w-8 justify-center',
			pinned
				? 'border-primary/30 bg-primary/10 text-primary'
				: 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground',
			className
		)}
		style="transform: scale({scale.current});"
		{...rest}
	>
		<span aria-hidden="true" class="relative inline-flex size-4 shrink-0">
			<!-- The shadow and ring sit on the surface at the tip, outside the moving pin. -->
			<span
				data-pin-shadow=""
				class="pointer-events-none absolute top-[94%] left-1/2 h-1 w-2.5 rounded-full bg-current blur-[1px]"
				style="opacity: {shadowOpacity.current}; transform: translate(-50%, -50%) scale({shadowScale.current});"
			></span>
			<span
				data-pin-ring=""
				class="pointer-events-none absolute top-[92%] left-1/2 size-1.5 rounded-full border border-primary"
				style="opacity: {ringOpacity.current}; transform: translate(-50%, -50%) scale({ringScale.current});"
			></span>
			<span
				data-pin-head=""
				class="relative inline-flex size-4"
				style="transform-origin: 50% 92%; transform: translateY({headY()}px) rotate({headRotate()}deg);"
			>
				<Pin class="size-4" />
				<span
					class="absolute inset-0 inline-flex"
					style="opacity: {fillOpacity.current};"
				>
					<Pin class="size-4 fill-current" />
				</span>
			</span>
		</span>
		{#if showLabel}
			<span aria-hidden="true" class="px-1.5">
				<TextMorph text={labelText} />
			</span>
		{/if}
	</button>
{/snippet}

{#if showLabel}
	{@render pinButton()}
{:else}
	<Tooltip content={pinTip} side="top">
		{@render pinButton()}
	</Tooltip>
{/if}
