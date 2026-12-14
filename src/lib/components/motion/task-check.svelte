<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const taskCheckMessages = {
		/** Accessible name used only when the row has no task text. */
		task: 'Task'
	};

	export type TaskCheckMessages = typeof taskCheckMessages;

	export interface TaskCheckProps
		extends Omit<HTMLInputAttributes, 'type' | 'checked' | 'class' | 'size'> {
		/** Whether the task is done, for controlled use (`bind:checked`). */
		checked?: boolean;
		/** Whether the task starts done when uncontrolled. Default: false */
		defaultChecked?: boolean;
		/** Called with the next state when the task is checked or unchecked. */
		onCheckedChange?: (checked: boolean) => void;
		/** Classes merged onto the root label element. */
		class?: string;
		/** The input element itself, for `bind:this` consumers. */
		element?: HTMLInputElement;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<TaskCheckMessages>;
		/** Play a check on done and a light tap on undo. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		children?: Snippet;
	}

	const CHECK_PATH = 'M6 12.5l4 4L18 8';

	// The strike is a pen stroke: it draws in wavy, then morphs straight. Both
	// paths share their commands, so `d` morphs point for point. Drawn in a
	// 100 by 6 box stretched over the text.
	const STRIKE_WAVY = 'M0 3C8 0.6 17 5.4 25 3S42 0.6 50 3S67 5.4 75 3S92 0.6 100 3';
	const STRIKE_FLAT = 'M0 3C8 3 17 3 25 3S42 3 50 3S67 3 75 3S92 3 100 3';

	function pathNumbers(d: string): number[] {
		return d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
	}
	const WAVY_NUMBERS = pathNumbers(STRIKE_WAVY);
	const FLAT_NUMBERS = pathNumbers(STRIKE_FLAT);
	/** Interpolates the strike path between its wavy (0) and flat (1) forms. */
	function strikeD(progress: number): string {
		let index = 0;
		return STRIKE_WAVY.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, () => {
			const from = WAVY_NUMBERS[index] ?? 0;
			const to = FLAT_NUMBERS[index] ?? from;
			index++;
			return String(Number((from + (to - from) * progress).toFixed(3)));
		});
	}

	// Checking runs as one beat: the fill pops in from the center, the mark
	// springs in as it draws, a ring ripples out, then the pen strikes across
	// the text. Unchecking mirrors it faster: the strike retracts first, then
	// the mark and fill shrink away.
	// The fill and mark land with a visible bounce, well under critical damping;
	// specific to this celebratory check.
	const FILL_SPRING = { stiffness: 520, damping: 14, mass: 0.6 } as const;
	const MARK_SPRING = { stiffness: 600, damping: 13, mass: 0.5 } as const;
	const FILL_OUT_MS = 140;
	const FILL_OUT_DELAY_MS = 80;
	const MARK_IN_MS = 220;
	const MARK_OUT_MS = 120;
	const MARK_DELAY_MS = 60;
	const RIPPLE_MS = 450;
	const STRIKE_IN_MS = 300;
	const STRIKE_IN_DELAY_MS = 160;
	const STRIKE_OUT_MS = 160;
	// Once drawn, the wavy stroke settles straight on a soft, springy morph.
	const STRAIGHTEN = { stiffness: 260, damping: 11, mass: 0.6 } as const;
	const STRAIGHTEN_DELAY_MS = 420;
	// The text gives a small nudge as the strike passes through it.
	const NUDGE_MS = 360;
	const NUDGE_DELAY_MS = 200;
	// The text dims as the strike lands, and brightens at once on undo.
	const DIM_DELAY_MS = 160;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { checkSound } from '../../sounds/check';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';

	let {
		defaultChecked = false,
		checked = $bindable(untrack(() => defaultChecked)),
		onCheckedChange,
		children,
		class: className,
		labels,
		sound = false,
		disabled = false,
		onchange,
		element = $bindable(),
		...rest
	}: TaskCheckProps = $props();

	const t = useMessages('TaskCheck', taskCheckMessages, () => labels);
	const reduce = useReducedMotion();
	const playCheck = useSound(checkSound, { enabled: () => sound });
	const playUncheck = useSound(tapSound, { enabled: () => sound });
	const hasText = $derived(children !== undefined);
	// Counts checks, so each one remounts the ripple and plays it again.
	let ripples = $state(0);

	const pressSpringOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const fillSpringOpts = {
		stiffness: FILL_SPRING.stiffness / FILL_SPRING.mass,
		damping: FILL_SPRING.damping / FILL_SPRING.mass
	};
	const markSpringOpts = {
		stiffness: MARK_SPRING.stiffness / MARK_SPRING.mass,
		damping: MARK_SPRING.damping / MARK_SPRING.mass
	};
	const straightenSpringOpts = {
		stiffness: STRAIGHTEN.stiffness / STRAIGHTEN.mass,
		damping: STRAIGHTEN.damping / STRAIGHTEN.mass
	};

	// Press feedback, driven by the label so a tap on the text presses the box too.
	const pressScale = new Spring(1, pressSpringOpts);
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current && !disabled ? 0.9 : 1;
	});

	const initialChecked = untrack(() => checked);
	const fillSpring = new Spring(initialChecked ? 1 : 0, fillSpringOpts);
	const fillTween = new Tween(initialChecked ? 1 : 0, { duration: FILL_OUT_MS, easing: easeOut });
	const fillOpacity = new Tween(initialChecked ? 1 : 0, { duration: 200, easing: easeOut });
	let fillMode = $state<'spring' | 'tween'>('tween');
	const fillScaleCurrent = () =>
		fillMode === 'spring' ? fillSpring.current : fillTween.current;

	const markScaleSpring = new Spring(initialChecked ? 1 : 0.4, markSpringOpts);
	const markScaleTween = new Tween(initialChecked ? 1 : 0.4, {
		duration: MARK_OUT_MS,
		easing: easeOut
	});
	let markScaleMode = $state<'tween' | 'spring'>('tween');
	const markScaleCurrent = () =>
		markScaleMode === 'spring' ? markScaleSpring.current : markScaleTween.current;
	const markPath = new Tween(initialChecked ? 1 : 0, { duration: MARK_IN_MS, easing: easeOut });
	const markOpacity = new Tween(initialChecked ? 1 : 0, {
		duration: MARK_IN_MS,
		easing: easeOut
	});

	const clipProgress = new Tween(initialChecked ? 1 : 0, {
		duration: STRIKE_IN_MS,
		easing: easeOut
	});
	const strikeOpacity = new Tween(initialChecked ? 1 : 0, {
		duration: 200,
		easing: easeOut
	});
	const morphSpring = new Spring(initialChecked ? 1 : 0, straightenSpringOpts);
	const nudgeX = new Tween(0, { duration: NUDGE_MS, easing: easeOut });

	let timers: ReturnType<typeof setTimeout>[] = [];
	function clearTimers() {
		for (const timer of timers) clearTimeout(timer);
		timers = [];
	}
	function later(ms: number, fn: () => void) {
		timers.push(setTimeout(fn, ms));
	}

	let previousChecked = untrack(() => checked);
	$effect(() => {
		void checked;
		untrack(() => {
			if (previousChecked === checked) return;
			previousChecked = checked;
			clearTimers();
			if (reduce.current) {
				fillMode = 'tween';
				void fillTween.set(checked ? 1 : 0, { duration: 200, easing: easeOut });
				void fillOpacity.set(checked ? 1 : 0, { duration: 200, easing: easeOut });
				markScaleMode = 'tween';
				void markScaleTween.set(1, { duration: MARK_OUT_MS, delay: 40, easing: easeOut });
				void markPath.set(1, { duration: 0 });
				void markOpacity.set(checked ? 1 : 0, {
					duration: checked ? MARK_IN_MS : MARK_OUT_MS,
					delay: checked ? MARK_DELAY_MS : 40,
					easing: easeOut
				});
				void clipProgress.set(checked ? 1 : 0, { duration: 200, easing: easeOut });
				void strikeOpacity.set(checked ? 1 : 0, { duration: 200, easing: easeOut });
				void morphSpring.set(checked ? 1 : 0, { instant: true });
				void nudgeX.set(0, { duration: 0 });
				return;
			}
			if (checked) {
				const fromFill = fillScaleCurrent();
				fillMode = 'spring';
				void fillSpring.set(fromFill, { instant: true });
				fillSpring.target = 1;
				void fillOpacity.set(1, { duration: 80, easing: easeOut });

				const fromMark = markScaleCurrent();
				markScaleMode = 'spring';
				void markScaleSpring.set(fromMark, { instant: true });
				later(MARK_DELAY_MS, () => (markScaleSpring.target = 1));
				void markPath.set(1, { duration: MARK_IN_MS, delay: MARK_DELAY_MS, easing: easeOut });
				void markOpacity.set(1, {
					duration: MARK_IN_MS,
					delay: MARK_DELAY_MS,
					easing: easeOut
				});

				void clipProgress.set(1, {
					duration: STRIKE_IN_MS,
					delay: STRIKE_IN_DELAY_MS,
					easing: easeOut
				});
				void strikeOpacity.set(1, {
					duration: 50,
					delay: STRIKE_IN_DELAY_MS,
					easing: easeOut
				});
				void morphSpring.set(0, { instant: true });
				later(STRAIGHTEN_DELAY_MS, () => (morphSpring.target = 1));

				void nudgeX.set(0, { duration: 0 });
				void nudgeX.set(2, {
					duration: NUDGE_MS * 0.4,
					delay: NUDGE_DELAY_MS,
					easing: easeOut
				});
				later(NUDGE_DELAY_MS + NUDGE_MS * 0.4, () =>
					void nudgeX.set(0, { duration: NUDGE_MS * 0.6, easing: easeOut })
				);
			} else {
				const fromFill = fillScaleCurrent();
				fillMode = 'tween';
				void fillTween.set(fromFill, { duration: 0 });
				void fillTween.set(0, {
					duration: FILL_OUT_MS,
					delay: FILL_OUT_DELAY_MS,
					easing: easeOut
				});
				void fillOpacity.set(0, {
					duration: FILL_OUT_MS,
					delay: FILL_OUT_DELAY_MS,
					easing: easeOut
				});

				const fromMark = markScaleCurrent();
				markScaleMode = 'tween';
				void markScaleTween.set(fromMark, { duration: 0 });
				void markScaleTween.set(0.4, { duration: MARK_OUT_MS, delay: 40, easing: easeOut });
				void markPath.set(0, { duration: MARK_OUT_MS, delay: 40, easing: easeOut });
				void markOpacity.set(0, { duration: MARK_OUT_MS, delay: 40, easing: easeOut });

				void clipProgress.set(0, { duration: STRIKE_OUT_MS, easing: easeOut });
				void strikeOpacity.set(0, { duration: 40, delay: 120, easing: easeOut });
				// Back to wavy only once it has fully retracted.
				later(200, () => void morphSpring.set(0, { instant: true }));
				void nudgeX.set(0, { duration: 0 });
			}
		});
	});

	$effect(() => {
		return () => clearTimers();
	});

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		onchange?.(event);
		if (event.defaultPrevented) return;
		const next = event.currentTarget.checked;
		if (next) {
			playCheck();
			ripples += 1;
		} else playUncheck();
		checked = next;
		onCheckedChange?.(next);
	}
</script>

<label
	class={cn(
		'inline-flex max-w-full min-w-0 cursor-pointer items-center gap-3 text-sm select-none',
		'has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-60',
		className
	)}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
>
	<input
		bind:this={element}
		type="checkbox"
		class="peer sr-only"
		{checked}
		{disabled}
		aria-label={hasText ? undefined : t('task')}
		onchange={handleChange}
		{...rest}
	/>
	<!-- Press feedback, driven by the label so a tap on the text presses the box too. -->
	<span
		aria-hidden="true"
		class={cn(
			'relative inline-flex size-5 shrink-0 rounded-full',
			'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background'
		)}
		style="transform: scale({pressScale.current});"
	>
		<span
			class={cn(
				'relative inline-flex size-5 items-center justify-center rounded-full border-2 transition-colors duration-200',
				checked ? 'border-primary' : 'border-muted-foreground/50'
			)}
		>
			<!-- A ring ripples out from the circle on each check. -->
			{#if ripples > 0 && !reduce.current}
				{#key ripples}
					<span
						aria-hidden="true"
						class="task-ripple pointer-events-none absolute -inset-0.5 rounded-full border-2 border-primary"
						style="animation-duration: {RIPPLE_MS}ms; animation-timing-function: {EASE_OUT_CSS};"
					></span>
				{/key}
			{/if}
			<!-- The fill pops in from the center with a bounce, a touch past the
				ring, and shrinks away on undo. -->
			<span
				class="absolute -inset-0.5 rounded-full bg-primary"
				style="opacity: {fillOpacity.current}; transform: scale({fillScaleCurrent()});"
			></span>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				class="relative size-3.5 text-primary-foreground"
				style="transform: scale({markScaleCurrent()});"
			>
				<path
					d={CHECK_PATH}
					pathLength="1"
					style="stroke-dasharray: 1; stroke-dashoffset: {1 - markPath.current}; opacity: {markOpacity.current};"
				/>
			</svg>
		</span>
	</span>
	<span
		class={cn(
			'relative min-w-0 truncate leading-5 transition-colors duration-200',
			checked ? 'text-muted-foreground' : 'text-foreground'
		)}
		style="transition-delay: {checked && !reduce.current
			? `${DIM_DELAY_MS}ms`
			: '0ms'}; transform: translateX({nudgeX.current}px);"
	>
		{@render children?.()}
		<!-- The strike, a pen stroke rather than text-decoration: it draws in
			wavy from the left, then settles straight. The box stretches with
			the text, and the stroke keeps its width. -->
		<!-- Drawn by a clip wiping left to right rather than pathLength: the
			stroke is non-scaling, and dash lengths then count in screen
			pixels, so a pathLength draw stops short of the end. -->
		<svg
			aria-hidden="true"
			viewBox="0 0 100 6"
			preserveAspectRatio="none"
			class="pointer-events-none absolute inset-x-0 top-[calc(50%+0.5px)] h-1.5 w-full -translate-y-1/2 overflow-visible"
			style="clip-path: inset(-2px {(1 - clipProgress.current) * 100}% -2px -2px); opacity: {strikeOpacity.current};"
		>
			<path
				d={strikeD(morphSpring.current)}
				fill="none"
				stroke="currentColor"
				stroke-width="1.25"
				stroke-linecap="round"
				vector-effect="non-scaling-stroke"
			/>
		</svg>
	</span>
</label>

<style>
	.task-ripple {
		animation: beui-task-ripple forwards;
	}
	@keyframes beui-task-ripple {
		from {
			transform: scale(1);
			opacity: 0.5;
		}
		to {
			transform: scale(2);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.task-ripple {
			animation: none;
		}
	}
</style>
