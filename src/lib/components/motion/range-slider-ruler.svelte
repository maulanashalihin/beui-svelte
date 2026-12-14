<script lang="ts" module>
	export interface RulerSliderProps {
		/** The current value (`bind:value`). */
		value?: number;
		/** The initial value when uncontrolled. Default: 0 */
		defaultValue?: number;
		/** Called with the snapped value whenever a drag or key press changes it. */
		onValueChange?: (value: number) => void;
		/** Lowest value on the track. Default: 0 */
		min?: number;
		/** Highest value on the track. Default: 100 */
		max?: number;
		/** Increment values snap to when dragging or using arrow keys. Default: 1 */
		step?: number;
		/** Ignores pointer and keyboard input. Default: false */
		disabled?: boolean;
		/** Accessible name for the slider handle. */
		'aria-label'?: string;
		/** Announced instead of the raw number. */
		formatValueText?: (value: number) => string;
		/** Play a tiny tick per step. Off by default. */
		sound?: boolean;
		/** Pixels between two steps. Default: 14 */
		gap?: number;
		/** Label every Nth step; those ticks are drawn tall. Default: 5 */
		majorEvery?: number;
		/** Unit shown next to the value. */
		unit?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { snapSliderValue, useSlider } from '../../hooks/use-slider.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		value = $bindable(),
		defaultValue,
		onValueChange,
		min = 0,
		max = 100,
		step = 1,
		disabled = false,
		'aria-label': ariaLabel,
		formatValueText,
		sound = false,
		gap = 14,
		majorEvery = 5,
		unit,
		class: className
	}: RulerSliderProps = $props();

	const reduce = useReducedMotion();
	let rootEl = $state<HTMLDivElement | null>(null);

	if (value === undefined) value = untrack(() => defaultValue ?? min);

	const decimals = $derived(String(step).split('.')[1]?.length ?? 0);
	const readout = (v: number) => v.toFixed(decimals);

	const slider = useSlider(untrack(() => ({
		value: () => value ?? min,
		setValue: (next) => (value = next),
		onValueChange,
		min: () => min,
		max: () => max,
		step: () => step,
		disabled: () => disabled,
		sound: () => sound,
		trackEl: () => rootEl,
		handleEl: () => rootEl
	})));

	// The range need not divide by the step (0–10 by 4). Full ticks stop at the
	// last whole one and max gets a tick of its own.
	const span = $derived(Number(((slider.max - slider.min) / slider.step).toFixed(6)));
	const wholeSteps = $derived(Math.floor(span));
	const remainder = $derived(span - wholeSteps);
	const maxOffset = $derived(span * gap);

	const ticks = $derived.by(() => {
		const list = Array.from({ length: wholeSteps + 1 }, (_, i) => ({
			value: Number((slider.min + i * slider.step).toFixed(6)),
			major: i % majorEvery === 0,
			offset: i * gap
		}));
		if (remainder > 0) list.push({ value: slider.max, major: true, offset: maxOffset });
		return list;
	});

	// Strip offset in px. While the pointer drives it, x owns the value;
	// outside of that the value owns x.
	const xTween = new Tween(untrack(() => -((slider.current - slider.min) / slider.step) * gap), {
		easing: easeOut
	});
	let interacting = false;
	let holding = false;
	let gesture = 0;

	$effect(() => {
		if (interacting) return;
		xTween.target = -((slider.current - slider.min) / slider.step) * gap;
	});

	function snapToTick(fromX: number) {
		const target = snapSliderValue(
			slider.min + (-fromX / gap) * slider.step,
			slider.min,
			slider.max,
			slider.step
		);
		const snapped = -((target - slider.min) / slider.step) * gap;
		const id = ++gesture;
		if (reduce.current) {
			xTween.set(snapped, { duration: 0 });
			interacting = false;
			return;
		}
		xTween.set(snapped, { duration: 260, easing: easeOut }).then(() => {
			if (gesture === id) interacting = false;
		});
	}

	function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		// A key press takes the scale back from momentum.
		gesture++;
		interacting = false;
		holding = false;
		slider.onKeyDown(event);
	}

	let dragStartClientX = 0;
	let dragStartX = 0;
	let lastClientX = 0;
	let lastAt = 0;
	let velocity = 0; // px/ms

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled) return;
		gesture++;
		interacting = true;
		holding = true;
		dragStartClientX = event.clientX;
		dragStartX = xTween.current;
		lastClientX = event.clientX;
		lastAt = performance.now();
		velocity = 0;
		capturePointer(event.currentTarget, event.pointerId);
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!holding) return;
		const now = performance.now();
		const dt = Math.max(1, now - lastAt);
		velocity = (event.clientX - lastClientX) / dt;
		lastClientX = event.clientX;
		lastAt = now;
		const next = Math.min(0, Math.max(-maxOffset, dragStartX + (event.clientX - dragStartClientX)));
		xTween.set(next, { duration: 0 });
		slider.commit(slider.min + (-next / gap) * slider.step);
	}

	function onPointerUp(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!holding) return;
		releasePointer(event.currentTarget, event.pointerId);
		holding = false;
		if (reduce.current) {
			snapToTick(xTween.current);
			return;
		}
		// Momentum: project with a 320ms time constant, softened like the
		// drag transition power, then settle onto the nearest tick.
		const projected = Math.min(
			0,
			Math.max(-maxOffset, xTween.current + velocity * 320 * 0.6)
		);
		snapToTick(projected);
	}
</script>

<div
	bind:this={rootEl}
	role="slider"
	tabindex={disabled ? -1 : 0}
	aria-label={ariaLabel}
	aria-valuemin={slider.min}
	aria-valuemax={slider.max}
	aria-valuenow={slider.current}
	aria-valuetext={formatValueText?.(slider.current) ??
		(unit ? `${readout(slider.current)} ${unit}` : undefined)}
	aria-disabled={disabled || undefined}
	onkeydown={onKeyDown}
	class={cn(
		'relative w-full touch-none overflow-hidden',
		TOUCH_GESTURE_CLASS,
		disabled ? 'pointer-events-none opacity-50' : 'cursor-grab active:cursor-grabbing',
		'rounded-2xl ring-foreground/30 outline-none focus-visible:ring-4',
		className
	)}
>
	<div class="pointer-events-none flex items-baseline justify-center gap-1 pt-1 pb-3">
		<span class="text-3xl font-semibold tabular-nums text-foreground">
			{readout(slider.current)}
		</span>
		{#if unit}<span class="text-sm text-muted-foreground">{unit}</span>{/if}
	</div>

	<!-- masked, not overlaid with background-coloured gradients — the fade has
		to work on any surface the slider is dropped onto -->
	<div
		class="relative h-12 [mask-image:linear-gradient(to_right,transparent,black_18%,black_82%,transparent)]"
		role="presentation"
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
	>
		<!-- strip — dragged directly, so momentum comes from the drag gesture -->
		<div
			class="absolute inset-y-0 left-1/2"
			style="transform: translateX({xTween.current}px); margin-left: {-gap / 2}px; width: {maxOffset + gap}px;"
		>
			{#each ticks as tick (tick.value)}
				<span
					class="absolute bottom-0 flex -translate-x-1/2 flex-col items-center pb-[18px]"
					style="left: {tick.offset + gap / 2}px;"
				>
					<span
						class={cn(
							'w-px rounded-full',
							// minor ticks at /45 clear the 3:1 non-text floor in both themes
							tick.major ? 'h-7 bg-foreground/70' : 'h-3.5 bg-foreground/45'
						)}
					></span>
					{#if tick.major}
						<span
							class="absolute bottom-0 text-[11px] tabular-nums text-muted-foreground"
						>
							{tick.value}
						</span>
					{/if}
				</span>
			{/each}
		</div>

		<!-- needle — the read head the scale moves under -->
		<div class="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2">
			<span class="block h-9 w-[3px] rounded-full bg-primary"></span>
		</div>
	</div>
</div>
