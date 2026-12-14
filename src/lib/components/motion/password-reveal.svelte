<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';

	export const passwordRevealMessages = {
		password: 'Password',
		show: 'Show password',
		hide: 'Hide password'
	};

	export type PasswordRevealMessages = typeof passwordRevealMessages;

	export interface PasswordRevealProps
		extends Omit<HTMLInputAttributes, 'type' | 'value' | 'class' | 'size' | 'autocomplete'> {
		/** The password, for controlled use (`bind:value`). */
		value?: string;
		/** The starting password when uncontrolled. Default: "" */
		defaultValue?: string;
		/** Called with the new text on every edit. */
		onValueChange?: (value: string) => void;
		/** Whether the password shows as plain text, for controlled use (`bind:visible`). */
		visible?: boolean;
		/** Whether it starts shown when uncontrolled. Default: false */
		defaultVisible?: boolean;
		/** Called with the next state when the eye button is pressed. */
		onVisibleChange?: (visible: boolean) => void;
		/** Browser autofill hint for the input. Default: "current-password" */
		autocomplete?: string;
		/** Classes for the input itself; `class` styles the outer wrapper. */
		inputClass?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<PasswordRevealMessages>;
		/** Play a glassy reveal on show and a light tap on hide. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the outer wrapper element. */
		class?: string;
		/** The input element itself, for `bind:this` consumers. */
		element?: HTMLInputElement;
	}

	// The reveal walks left to right: each dot bursts and its letter drops in on
	// a bouncy spring, the start times spread so the word lands within ~0.35s.
	const REVEAL_STEP = 0.035;
	const REVEAL_SPAN = 0.3;
	// Hiding walks right to left and runs quicker, so masking never lags.
	const HIDE_STEP = 0.018;
	const HIDE_SPAN = 0.14;
	// Letters land with a visible bounce: well under critical damping, so each
	// one overshoots its line once and settles. Specific to this playful reveal.
	const LETTER_SPRING = { stiffness: 520, damping: 13, mass: 0.6 } as const;
	// Dots pop back in with the same character, a touch stiffer so masking
	// still reads as quick.
	const DOT_SPRING = { stiffness: 640, damping: 15, mass: 0.5 } as const;
	const BURST_MS = 200;
	const QUICK_MS = 120;
	// The lids morph between open and shut on an underdamped spring, so the eye
	// snaps open with a little overshoot instead of easing like a fade.
	const LID_SPRING = { stiffness: 480, damping: 17, mass: 0.6 } as const;
	const PUPIL_SPRING = { stiffness: 600, damping: 14, mass: 0.5 } as const;
	// How far the pupil can look from center, in units of the 24-unit icon:
	// wider than tall, so it stays inside the almond. It reaches the edge once
	// the pointer is LOOK_REACH px away; closer in, it looks proportionally less.
	const LOOK_X = 2.8;
	const LOOK_Y = 1.6;
	const LOOK_REACH = 160;
	const FADE_MS = 150;
	const BULLET = '•';

	// Eye lids as matching cubic curves, so `d` morphs point for point. Open is
	// a full almond (about 14 of 24 units tall, so it reads as an eye at icon
	// size); shut drops the upper lid onto the lower one as a closed-eye arc.
	const LID_UPPER_OPEN = 'M1.5 12C5 2.5 19 2.5 22.5 12';
	const LID_LOWER_OPEN = 'M1.5 12C5 21.5 19 21.5 22.5 12';
	const LID_SHUT = 'M1.5 12C5 17 19 17 22.5 12';
	// Lashes fan down from the shut lid, left to right.
	const LASHES = ['M6 15.3 4.6 17.8', 'M12 16.8v2.8', 'M18 15.3 19.4 17.8'];

	function pathNumbers(d: string): number[] {
		return d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
	}
	/** Interpolates a path between two forms with the same command structure. */
	function morphD(from: string, to: string, progress: number): string {
		const fromNumbers = pathNumbers(from);
		const toNumbers = pathNumbers(to);
		let index = 0;
		return from.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, () => {
			const a = fromNumbers[index] ?? 0;
			const b = toNumbers[index] ?? a;
			index++;
			return String(Number((a + (b - a) * progress).toFixed(3)));
		});
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { onDestroy, untrack } from 'svelte';
	import { SPRING_MOUSE, SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { revealSound } from '../../sounds/reveal';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	/** One caret move in the field: where it sits, and a count of moves. */
	interface CaretMove {
		/** How far along the text the caret sits, 0 at the start to 1 at the end. */
		ratio: number;
		/** Bumps on every move, so a move to the same spot still counts. */
		tick: number;
	}

	/** How far along the text the caret sits, 0 at the start to 1 at the end. */
	function caretRatio(input: HTMLInputElement) {
		const length = input.value.length;
		return length ? (input.selectionEnd ?? length) / length : 0;
	}

	type CharMotion = {
		char: string;
		letterSpring: Spring<number> | null;
		letterTween: Tween<number> | null;
		letterOpacity: Tween<number>;
		letterBlur: Tween<number>;
		dotScale: Spring<number> | Tween<number>;
		dotOpacity: Tween<number>;
	};

	interface Run {
		/** Bumps on every toggle, so a new run remounts its characters. */
		id: number;
		/** True while showing letters, false while masking them. */
		reveal: boolean;
		/** The text the run animates; it ends early if the value changes. */
		text: string;
		chars: CharMotion[];
	}

	let {
		defaultValue = '',
		defaultVisible = false,
		value = $bindable(untrack(() => defaultValue)),
		visible = $bindable(untrack(() => defaultVisible)),
		onValueChange,
		onVisibleChange,
		autocomplete = 'current-password',
		inputClass: inputClassName,
		labels,
		sound = false,
		class: className,
		id: idProp,
		disabled = false,
		onchange,
		oninput,
		onselect,
		element = $bindable(),
		...rest
	}: PasswordRevealProps = $props();

	const t = useMessages('PasswordReveal', passwordRevealMessages, () => labels);
	const reduce = useReducedMotion();
	const hoverCapable = useHoverCapable();
	const generatedId = untrack(
		() => `beui-password-${Math.random().toString(36).slice(2, 10)}`
	);
	const id = $derived(idProp ?? generatedId);
	const playShow = useSound(revealSound, { enabled: () => sound });
	const playHide = useSound(tapSound, { enabled: () => sound });

	let run = $state<Run | null>(null);
	let runTimers: ReturnType<typeof setTimeout>[] = [];
	let runCounter = 0;
	// An edit (or a parent changing the value) ends the run at once.
	const active = $derived(run !== null && run.text === value ? run : null);

	const letterSpringOpts = {
		stiffness: LETTER_SPRING.stiffness / LETTER_SPRING.mass,
		damping: LETTER_SPRING.damping / LETTER_SPRING.mass
	};
	const dotSpringOpts = {
		stiffness: DOT_SPRING.stiffness / DOT_SPRING.mass,
		damping: DOT_SPRING.damping / DOT_SPRING.mass
	};
	const lidSpringOpts = {
		stiffness: LID_SPRING.stiffness / LID_SPRING.mass,
		damping: LID_SPRING.damping / LID_SPRING.mass
	};
	const pupilSpringOpts = {
		stiffness: PUPIL_SPRING.stiffness / PUPIL_SPRING.mass,
		damping: PUPIL_SPRING.damping / PUPIL_SPRING.mass
	};
	const mouseSpringOpts = {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	};
	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	function clearRunTimers() {
		for (const timer of runTimers) clearTimeout(timer);
		runTimers = [];
	}

	function createRun(text: string, reveal: boolean): Run {
		clearRunTimers();
		const chars = Array.from(text);
		const count = chars.length;
		const step = reveal
			? Math.min(REVEAL_STEP, REVEAL_SPAN / count)
			: Math.min(HIDE_STEP, HIDE_SPAN / count);
		const motions: CharMotion[] = chars.map((char, index) => {
			const delayMs = (reveal ? index : count - 1 - index) * step * 1000;
			let letterSpring: Spring<number> | null = null;
			let letterTween: Tween<number> | null = null;
			let dotScale: Spring<number> | Tween<number>;
			let dotOpacity: Tween<number>;
			let letterOpacity: Tween<number>;
			let letterBlur: Tween<number>;
			if (reveal) {
				letterSpring = new Spring(0, letterSpringOpts);
				const spring = letterSpring;
				runTimers.push(setTimeout(() => (spring.target = 1), delayMs));
				letterOpacity = new Tween(0, { duration: QUICK_MS, easing: easeOut });
				void letterOpacity.set(1, { duration: QUICK_MS, delay: delayMs, easing: easeOut });
				letterBlur = new Tween(3, { duration: BURST_MS, easing: easeOut });
				void letterBlur.set(0, { duration: BURST_MS, delay: delayMs, easing: easeOut });
				dotScale = new Tween(1, { duration: BURST_MS, easing: easeOut });
				void dotScale.set(2.2, { duration: BURST_MS, delay: delayMs, easing: easeOut });
				dotOpacity = new Tween(1, { duration: BURST_MS, easing: easeOut });
				void dotOpacity.set(0, { duration: BURST_MS, delay: delayMs, easing: easeOut });
			} else {
				letterTween = new Tween(0, { duration: QUICK_MS, easing: easeOut });
				void letterTween.set(1, { duration: QUICK_MS, delay: delayMs, easing: easeOut });
				letterOpacity = new Tween(1, { duration: QUICK_MS, easing: easeOut });
				void letterOpacity.set(0, { duration: QUICK_MS, delay: delayMs, easing: easeOut });
				letterBlur = new Tween(0, { duration: QUICK_MS, easing: easeOut });
				void letterBlur.set(2, { duration: QUICK_MS, delay: delayMs, easing: easeOut });
				const spring = new Spring(0, dotSpringOpts);
				dotScale = spring;
				runTimers.push(setTimeout(() => (spring.target = 1), delayMs + 40));
				dotOpacity = new Tween(0, { duration: QUICK_MS, easing: easeOut });
				void dotOpacity.set(1, {
					duration: QUICK_MS,
					delay: delayMs + 40,
					easing: easeOut
				});
			}
			return { char, letterSpring, letterTween, letterOpacity, letterBlur, dotScale, dotOpacity };
		});
		const created: Run = { id: ++runCounter, reveal, text, chars: motions };
		// The character that finishes last ends the run. Springs have no
		// completion event in svelte/motion, so settle time is approximated
		// from the spring constants (the last frames are visually still).
		const lastDelayMs = (count - 1) * step * 1000;
		const settleMs = reveal ? 650 : 550;
		runTimers.push(
			setTimeout(() => {
				if (run?.id === created.id) run = null;
			}, lastDelayMs + settleMs)
		);
		return created;
	}

	// The latest caret move, so the eye can glance at it. `tick` changes on
	// every move, even to the same spot, so each one draws the eye again.
	let caret = $state<CaretMove | null>(null);
	const trackCaret = (input: HTMLInputElement) =>
		(caret = { ratio: caretRatio(input), tick: (caret?.tick ?? 0) + 1 });

	// Clicks and arrow keys move the caret without a select or change event;
	// selectionchange catches every move while the field has focus.
	$effect(() => {
		const onSelectionChange = () => {
			if (element && document.activeElement === element) {
				caret = { ratio: caretRatio(element), tick: (caret?.tick ?? 0) + 1 };
			}
		};
		document.addEventListener('selectionchange', onSelectionChange);
		return () => document.removeEventListener('selectionchange', onSelectionChange);
	});

	// Start a run whenever `visible` flips, from a press or from a parent.
	let lastVisible = untrack(() => visible);
	$effect(() => {
		void visible;
		void value;
		untrack(() => {
			if (lastVisible === visible) return;
			lastVisible = visible;
			const input = element;
			const chars = Array.from(value);
			// Only plain ASCII lines up glyph for glyph with the browser's mask, and
			// a scrolled input would put the layer out of step: those just swap.
			const fits =
				input !== null &&
				input !== undefined &&
				input.scrollWidth <= input.clientWidth &&
				chars.every((c) => c >= ' ' && c <= '~');
			if (reduce.current || chars.length === 0 || !fits) {
				run = null;
				clearRunTimers();
				return;
			}
			run = createRun(value, visible);
		});
	});

	onDestroy(() => clearRunTimers());

	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		// React's `onChange` fires per edit; Svelte's native `onchange` commits
		// on blur, so the React-style handler is called from the input event.
		oninput?.(event);
		onchange?.(event);
		trackCaret(event.currentTarget);
		value = event.currentTarget.value;
		onValueChange?.(event.currentTarget.value);
	}

	function toggle() {
		const next = !visible;
		if (next) playShow();
		else playHide();
		visible = next;
		onVisibleChange?.(next);
	}

	const ariaLabel = $derived(
		rest['aria-label'] ?? (rest['aria-labelledby'] ? undefined : t('password'))
	);

	// Eye button press feedback.
	const eyeScale = new Spring(1, pressSpringOpts);
	let eyePressed = $state(false);
	$effect(() => {
		eyeScale.target = eyePressed && !reduce.current && !disabled ? 0.88 : 1;
	});

	// Eye: lids, pupil pop, look springs and lashes.
	const lidSpring = new Spring(untrack(() => (visible ? 1 : 0)), lidSpringOpts);
	const pupilScaleSpring = new Spring(untrack(() => (visible ? 1 : 0)), pupilSpringOpts);
	const pupilScaleTween = new Tween(untrack(() => (visible ? 1 : 0)), {
		duration: QUICK_MS,
		easing: easeOut
	});
	let pupilMode = $state<'spring' | 'tween'>('tween');
	const pupilScaleCurrent = () =>
		pupilMode === 'spring' ? pupilScaleSpring.current : pupilScaleTween.current;
	const pupilOpacity = new Tween(untrack(() => (visible ? 1 : 0)), {
		duration: QUICK_MS,
		easing: easeOut
	});
	const lookX = new Spring(0, mouseSpringOpts);
	const lookY = new Spring(0, mouseSpringOpts);
	let svgEl = $state<SVGSVGElement | null>(null);
	const lashLength = LASHES.map(
		() => new Tween(untrack(() => (visible ? 0 : 1)), { duration: BURST_MS, easing: easeOut })
	);
	const lashOpacity = LASHES.map(
		() =>
			new Tween(untrack(() => (visible ? 1 : 0)), {
				duration: QUICK_MS,
				easing: easeOut
			})
	);
	let eyeTimers: ReturnType<typeof setTimeout>[] = [];

	let previousEyeVisible = untrack(() => visible);
	$effect(() => {
		void visible;
		untrack(() => {
			if (previousEyeVisible === visible) return;
			previousEyeVisible = visible;
			for (const timer of eyeTimers) clearTimeout(timer);
			eyeTimers = [];

			if (reduce.current) void lidSpring.set(visible ? 1 : 0, { instant: true });
			else lidSpring.target = visible ? 1 : 0;

			if (reduce.current) {
				void pupilOpacity.set(visible ? 1 : 0, { duration: FADE_MS, easing: easeOut });
			} else if (visible) {
				const from = pupilScaleCurrent();
				pupilMode = 'spring';
				void pupilScaleSpring.set(from, { instant: true });
				eyeTimers.push(setTimeout(() => (pupilScaleSpring.target = 1), 80));
				void pupilOpacity.set(1, { duration: QUICK_MS, delay: 80, easing: easeOut });
			} else {
				const from = pupilScaleCurrent();
				pupilMode = 'tween';
				void pupilScaleTween.set(from, { duration: 0 });
				void pupilScaleTween.set(0, { duration: QUICK_MS, easing: easeOut });
				void pupilOpacity.set(0, { duration: QUICK_MS, easing: easeOut });
			}

			LASHES.forEach((_, index) => {
				const delay = 100 + index * 40;
				if (reduce.current) {
					void lashLength[index]!.set(1, { duration: 0 });
					void lashOpacity[index]!.set(visible ? 0 : 1, {
						duration: FADE_MS,
						easing: easeOut
					});
				} else if (visible) {
					void lashLength[index]!.set(0, { duration: QUICK_MS, easing: easeOut });
					void lashOpacity[index]!.set(0, { duration: QUICK_MS, easing: easeOut });
				} else {
					void lashLength[index]!.set(1, {
						duration: BURST_MS,
						delay,
						easing: easeOut
					});
					void lashOpacity[index]!.set(1, {
						duration: QUICK_MS,
						delay,
						easing: easeOut
					});
				}
			});
		});
	});

	// Mouse aware: while open, the pupil looks toward the pointer anywhere on
	// the page, further the farther away it is. Touch has no hover to follow,
	// so there the pupil rests centered.
	$effect(() => {
		const follow = visible && !reduce.current && hoverCapable.current;
		const currentCaret = caret;
		if (follow) {
			// Typing or moving the caret draws the eye to it, along the text to the
			// left: far left with the caret at the start, nearly centered at the end.
			if (currentCaret) {
				lookX.target = -LOOK_X + (LOOK_X - 0.6) * currentCaret.ratio;
				lookY.target = 0;
			}
			const onMove = (event: PointerEvent) => {
				if (event.pointerType === 'touch') return;
				const box = svgEl?.getBoundingClientRect();
				if (!box) return;
				const dx = event.clientX - (box.left + box.width / 2);
				const dy = event.clientY - (box.top + box.height / 2);
				const distance = Math.hypot(dx, dy);
				if (distance < 1) {
					lookX.target = 0;
					lookY.target = 0;
					return;
				}
				const reach = Math.min(1, distance / LOOK_REACH);
				lookX.target = (dx / distance) * LOOK_X * reach;
				lookY.target = (dy / distance) * LOOK_Y * reach;
			};
			window.addEventListener('pointermove', onMove, { passive: true });
			return () => window.removeEventListener('pointermove', onMove);
		}
		// Shut, or with motion reduced, the pupil rests centered.
		lookX.target = 0;
		lookY.target = 0;
	});

	function letterStyle(motion: CharMotion, reveal: boolean): string {
		if (reveal) {
			const p = motion.letterSpring?.current ?? 1;
			return `opacity: ${motion.letterOpacity.current}; transform: translateY(${-7 * (1 - p)}px) scale(${0.4 + 0.6 * p}); filter: blur(${motion.letterBlur.current}px);`;
		}
		const p = motion.letterTween?.current ?? 1;
		return `opacity: ${motion.letterOpacity.current}; transform: translateY(${2 * p}px) scaleY(${1 - 0.8 * p}); filter: blur(${motion.letterBlur.current}px);`;
	}

	function dotStyle(motion: CharMotion): string {
		return `opacity: ${motion.dotOpacity.current}; transform: scale(${motion.dotScale.current});`;
	}
</script>

{#snippet eyeTip()}
	{visible ? t('hide') : t('show')}
{/snippet}

{#snippet eyeIcon()}
	<svg
		bind:this={svgEl}
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		class="size-[18px] overflow-visible"
	>
		<!-- The upper lid falls onto the lower one, which sags a touch to meet it. -->
		<path d={morphD(LID_SHUT, LID_UPPER_OPEN, lidSpring.current)} />
		<path d={morphD(LID_SHUT, LID_LOWER_OPEN, lidSpring.current)} />
		<!-- The pupil shrinks away as the lid closes and pops back with a bounce.
			The group carries where it looks; the circle carries the pop. -->
		<g style="transform: translate({lookX.current}px, {lookY.current}px);">
			<circle
				cx="12"
				cy="12"
				r="3.4"
				style="transform-box: fill-box; transform-origin: center; transform: scale({pupilScaleCurrent()}); opacity: {pupilOpacity.current};"
			/>
		</g>
		<!-- Lashes fan out one by one once the lid has shut, and tuck away
			first on the way open. -->
		{#each LASHES as lash, index (lash)}
			<path
				d={lash}
				style="stroke-dasharray: 1; stroke-dashoffset: {1 - lashLength[index]!.current}; opacity: {lashOpacity[index]!.current};"
				pathLength="1"
			/>
		{/each}
	</svg>
{/snippet}

<div class={cn('relative w-full', className)}>
	<input
		{...rest}
		bind:this={element}
		{id}
		type={visible ? 'text' : 'password'}
		{value}
		oninput={handleInput}
		onselect={(event) => {
			onselect?.(event);
			trackCaret(event.currentTarget);
		}}
		{disabled}
		autocomplete={autocomplete as HTMLInputAttributes['autocomplete']}
		aria-label={ariaLabel}
		spellcheck={false}
		autocapitalize="off"
		autocorrect="off"
		class={cn(
			'h-9 w-full rounded-full border border-border bg-background pr-10 pl-3.5 font-mono text-sm',
			'caret-foreground placeholder:text-muted-foreground placeholder:font-sans',
			'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:cursor-not-allowed disabled:opacity-50',
			active ? 'text-transparent' : 'text-foreground',
			inputClassName
		)}
	/>
	{#if active}
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-px flex items-center pr-10 pl-3.5 font-mono text-sm whitespace-pre text-foreground overflow-hidden"
		>
			{#each active.chars as motion, index (index)}
				<span class="relative inline-block">
					<!-- The letter drops in from above, small and soft, and bounces onto
						its line; hiding squashes it flat into the baseline. Blur
						and opacity run on short tweens so the spring's overshoot
						never pushes them past their ends. -->
					<span
						class="inline-block origin-bottom"
						style={letterStyle(motion, active.reveal)}>{motion.char}</span
					>
					<!-- The dot bursts outward as its letter lands, and pops back in on
						a spring when the letter squashes away. -->
					<span
						class="absolute inset-0 flex items-center justify-center"
						style={dotStyle(motion)}>{BULLET}</span
					>
				</span>
			{/each}
		</div>
	{/if}
	<div class="absolute inset-y-0 right-1 flex items-center">
		<Tooltip content={eyeTip}>
			<button
				type="button"
				aria-label={t('show')}
				aria-pressed={visible}
				aria-controls={id}
				{disabled}
				onclick={toggle}
				onpointerdown={() => (eyePressed = true)}
				onpointerup={() => (eyePressed = false)}
				onpointerleave={() => (eyePressed = false)}
				onpointercancel={() => (eyePressed = false)}
				class={cn(
					'flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200',
					'hover:bg-muted/60 hover:text-foreground',
					'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
					'disabled:pointer-events-none disabled:opacity-50'
				)}
				style="transform: scale({eyeScale.current});"
			>
				{@render eyeIcon()}
			</button>
		</Tooltip>
	</div>
</div>
