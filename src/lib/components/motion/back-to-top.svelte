<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export const backToTopMessages = {
		backToTop: 'Back to top'
	};

	export type BackToTopMessages = typeof backToTopMessages;

	/** A scroll container element, or a React-style ref object holding one. */
	export type BackToTopTarget = HTMLElement | { current: HTMLElement | null };

	export interface BackToTopProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** The scroll container to watch and scroll. Default: the window */
		target?: BackToTopTarget | null;
		/** How far the content must scroll before the button shows, in px. Default: 300 */
		threshold?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<BackToTopMessages>;
		/** Play a rising lift when pressed. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// The button springs up this far into place as it appears, and sinks back
	// on exit.
	const RISE = 14;
	// The entrance lands with a small bounce; looser than the shared springs so
	// the overshoot reads on a 14px rise. The exit mirrors it, faster, no bounce.
	const POP_SPRING = { stiffness: 420, damping: 15, mass: 0.7 } as const;
	const FADE_MS = 180;
	const EXIT_MS = 150;
	// Pressing launches the arrow up and out of the button, then a fresh one
	// springs up from below into place.
	const LAUNCH_MS = 160;
	const LAUNCH_HEIGHT = -22;
	const REFILL_FROM = 14;
	const REFILL = { stiffness: 520, damping: 14, mass: 0.6 } as const;
	// Once the ring completes at the end of the page, the arrow hops once.
	const HOP_MS = 360;
	const DONE_AT = 0.995;
	// Ring geometry in a 40 by 40 view box: the stroke sits on the button's edge.
	const RADIUS = 19;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

	function resolveTarget(target: BackToTopTarget | null | undefined): HTMLElement | null {
		if (!target) return null;
		if ('current' in target) return target.current;
		return target;
	}
</script>

<script lang="ts">
	import { ArrowUp } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { onDestroy, untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { liftSound } from '../../sounds/lift';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);

	let {
		target,
		threshold = 300,
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		onclick,
		onpointerdown,
		onpointerup,
		onpointerleave,
		onpointercancel,
		...rest
	}: BackToTopProps = $props();

	const t = useMessages('BackToTop', backToTopMessages, () => labels);
	const reduce = useReducedMotion();
	const play = useSound(liftSound, { enabled: () => sound });
	const label = $derived(t('backToTop'));

	const popSpringOpts = {
		stiffness: POP_SPRING.stiffness / POP_SPRING.mass,
		damping: POP_SPRING.damping / POP_SPRING.mass
	};
	const refillSpringOpts = {
		stiffness: REFILL.stiffness / REFILL.mass,
		damping: REFILL.damping / REFILL.mass
	};
	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	let visible = $state(false);
	let scrollProgress = $state(0);

	function readScroll(container: HTMLElement | null): { y: number; progress: number } {
		if (container) {
			const y = container.scrollTop;
			const max = container.scrollHeight - container.clientHeight;
			return { y, progress: max > 0 ? Math.min(1, Math.max(0, y / max)) : 0 };
		}
		const y = window.scrollY;
		const max = document.documentElement.scrollHeight - window.innerHeight;
		return { y, progress: max > 0 ? Math.min(1, Math.max(0, y / max)) : 0 };
	}

	// Watch the container (or window); pick up a position already scrolled on mount.
	$effect(() => {
		const container = resolveTarget(target);
		const update = () => {
			const result = readScroll(container);
			visible = result.y > threshold;
			scrollProgress = result.progress;
		};
		update();
		const scrollTarget: HTMLElement | Window = container ?? window;
		scrollTarget.addEventListener('scroll', update, { passive: true });
		window.addEventListener('resize', update);
		return () => {
			scrollTarget.removeEventListener('scroll', update);
			window.removeEventListener('resize', update);
		};
	});

	// Presence: the button springs in past the threshold and sinks back out
	// below it, inert while it leaves (the React PresenceGate).
	const rootYSpring = new Spring(RISE, popSpringOpts);
	const rootYTween = new Tween(RISE, { duration: EXIT_MS, easing: easeOut });
	const rootOpacity = new Tween(0, { duration: FADE_MS, easing: easeOut });
	let rootMode = $state<'spring' | 'tween'>('spring');
	const rootYCurrent = () =>
		rootMode === 'spring' ? rootYSpring.current : rootYTween.current;
	let mounted = $state(false);
	let exiting = $state(false);
	let exitTimer: ReturnType<typeof setTimeout> | undefined;

	let previousVisible = false;
	$effect(() => {
		void visible;
		untrack(() => {
			if (previousVisible === visible) return;
			previousVisible = visible;
			clearTimeout(exitTimer);
			if (visible) {
				mounted = true;
				exiting = false;
				rootMode = 'spring';
				void rootYSpring.set(reduce.current ? 0 : RISE, { instant: true });
				void rootOpacity.set(0, { duration: 0 });
				void rootOpacity.set(1, { duration: FADE_MS, easing: easeOut });
				rootYSpring.target = 0;
			} else if (mounted) {
				exiting = true;
				const from = rootYCurrent();
				rootMode = 'tween';
				void rootYTween.set(from, { duration: 0 });
				void rootOpacity.set(0, { duration: EXIT_MS, easing: easeOut });
				void rootYTween.set(reduce.current ? 0 : RISE, {
					duration: EXIT_MS,
					easing: easeOut
				});
				exitTimer = setTimeout(() => {
					mounted = false;
					exiting = false;
				}, EXIT_MS + 20);
			}
		});
	});
	onDestroy(() => clearTimeout(exitTimer));

	// The ring has filled: the arrow turns primary and hops once.
	const done = $derived(scrollProgress >= DONE_AT);
	const arrowYSpring = new Spring(0, refillSpringOpts);
	const arrowYTween = new Tween(0, { duration: HOP_MS, easing: easeOut });
	let arrowMode = $state<'tween' | 'spring'>('tween');
	const arrowOpacity = new Tween(1, { duration: FADE_MS, easing: easeOut });
	const arrowYCurrent = () =>
		arrowMode === 'spring' ? arrowYSpring.current : arrowYTween.current;
	let arrowRun = 0;

	let previousDone = untrack(() => done);
	$effect(() => {
		void done;
		untrack(() => {
			if (previousDone === done) return;
			const becameDone = done;
			previousDone = done;
			if (!becameDone || reduce.current) return;
			const run = ++arrowRun;
			const from = arrowYCurrent();
			arrowMode = 'tween';
			void arrowYTween.set(from, { duration: 0 });
			void arrowYTween.set(-4, { duration: HOP_MS * 0.4, easing: easeOut });
			setTimeout(() => {
				if (run !== arrowRun) return;
				void arrowYTween.set(0, { duration: HOP_MS * 0.6, easing: easeOut });
			}, HOP_MS * 0.4);
		});
	});

	async function launch() {
		const run = ++arrowRun;
		const from = arrowYCurrent();
		arrowMode = 'tween';
		void arrowYTween.set(from, { duration: 0 });
		void arrowOpacity.set(0, { duration: LAUNCH_MS, easing: easeIn });
		await arrowYTween.set(LAUNCH_HEIGHT, { duration: LAUNCH_MS, easing: easeIn });
		if (run !== arrowRun) return;
		void arrowYTween.set(REFILL_FROM, { duration: 0 });
		void arrowOpacity.set(1, { duration: FADE_MS, easing: easeOut });
		arrowMode = 'spring';
		void arrowYSpring.set(REFILL_FROM, { instant: true });
		arrowYSpring.target = 0;
	}

	const pressScale = new Spring(1, pressSpringOpts);
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.92 : 1;
	});

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		play();
		if (!reduce.current) void launch();
		const behavior: ScrollBehavior = reduce.current ? 'auto' : 'smooth';
		const container = resolveTarget(target);
		if (container) container.scrollTo({ top: 0, behavior });
		else window.scrollTo({ top: 0, behavior });
	}
</script>

{#snippet tip()}
	{label}
{/snippet}

{#if mounted}
	<Tooltip content={tip} side="left">
		<button
			bind:this={element}
			type="button"
			aria-label={label}
			{...rest}
			inert={exiting || undefined}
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
				'relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground transition-colors duration-200 hover:text-foreground',
				'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
				'disabled:pointer-events-none disabled:opacity-50',
				className
			)}
			style="pointer-events: {exiting
				? 'none'
				: 'auto'}; opacity: {rootOpacity.current}; transform: translateY({rootYCurrent()}px) scale({pressScale.current});"
		>
			<svg
				viewBox="0 0 40 40"
				fill="none"
				aria-hidden="true"
				class="absolute inset-0 size-full -rotate-90"
			>
				<circle cx="20" cy="20" r={RADIUS} stroke-width="2" class="stroke-border" />
				<circle
					cx="20"
					cy="20"
					r={RADIUS}
					stroke-width="2"
					stroke-linecap="round"
					class="stroke-primary"
					style="stroke-dasharray: {CIRCUMFERENCE}; stroke-dashoffset: {CIRCUMFERENCE *
						(1 - scrollProgress)};"
				/>
			</svg>
			<!-- Clipped inside the ring, so the launched arrow leaves through
				the top of the button rather than flying over the page. -->
			<span
				class="absolute inset-[3px] flex items-center justify-center overflow-hidden rounded-full"
			>
				<span
					class={cn(
						'relative inline-flex transition-colors duration-200',
						done && 'text-primary'
					)}
					style="transform: translateY({arrowYCurrent()}px); opacity: {arrowOpacity.current};"
				>
					<ArrowUp class="size-4" strokeWidth={2.25} aria-hidden="true" />
				</span>
			</span>
		</button>
	</Tooltip>
{/if}
