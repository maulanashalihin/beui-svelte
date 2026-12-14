<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const slideActionButtonMessages = {
		complete: 'Complete',
		thumbLabel: 'Slide action'
	};

	export type SlideActionButtonMessages = typeof slideActionButtonMessages;

	export interface SlideActionButtonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Label shown once the slide completes. Falls back to the complete message. */
		completeLabel?: string | Snippet;
		/** Fraction of the track (0 to 1) the thumb must pass to complete. Default: 0.82 */
		threshold?: number;
		/** Time before the thumb slides back after completing (ms). Default: 1200 */
		resetDelay?: number;
		/** Called when the thumb is released past the threshold, or on Enter or Space. */
		onComplete?: () => void;
		/** Classes merged onto the draggable thumb. */
		thumbClass?: string;
		/** Classes merged onto the fill that trails the thumb. */
		fillClass?: string;
		/** Override any built-in string. */
		labels?: Partial<SlideActionButtonMessages>;
		/** Accessible name for the thumb. Falls back to the thumbLabel message. */
		thumbLabel?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const ICON_PATHS = [
		[8, 5, 15, 12, 8, 19],
		[7, 8, 12, 14, 17, 10],
		[5, 12, 10, 17, 19, 7]
	] as const;

	function morphIconPath(p: number) {
		const clamp = Math.min(1, Math.max(0, p));
		const seg = clamp < 0.5 ? 0 : 1;
		const t = clamp < 0.5 ? clamp * 2 : (clamp - 0.5) * 2;
		const a = ICON_PATHS[seg];
		const b = ICON_PATHS[seg + 1];
		const nums = a.map((v, i) => v + (b[i] - v) * t);
		return `M ${nums[0]} ${nums[1]} L ${nums[2]} ${nums[3]} L ${nums[4]} ${nums[5]}`;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { TOUCH_GESTURE_CLASS, TOUCH_GESTURE_CONTENT_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		children,
		completeLabel,
		threshold = 0.82,
		resetDelay = 1200,
		onComplete,
		thumbClass,
		fillClass,
		class: className,
		labels,
		thumbLabel,
		...rest
	}: SlideActionButtonProps = $props();

	const t = useMessages('slideActionButton', slideActionButtonMessages, () => labels);
	const reduce = useReducedMotion();

	let trackEl = $state<HTMLDivElement | null>(null);
	let thumbEl = $state<HTMLButtonElement | null>(null);
	let maxDistance = $state(0);
	let completed = $state(false);
	let completedRef = false;
	let resetTimer: ReturnType<typeof setTimeout> | null = null;

	const x = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let dragging = $state(false);

	$effect(() => {
		pressScale.target = dragging && !reduce.current && !completed ? 0.94 : 1;
	});

	$effect(() => {
		const track = trackEl;
		const thumb = thumbEl;
		if (!track || !thumb) return;
		const measure = () => {
			maxDistance = Math.max(track.clientWidth - thumb.clientWidth - 8, 0);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(track);
		observer.observe(thumb);
		return () => observer.disconnect();
	});

	import { onDestroy } from 'svelte';
	onDestroy(() => {
		if (resetTimer) clearTimeout(resetTimer);
	});

	const safeDistance = $derived(Math.max(maxDistance, 1));
	const dragProgress = $derived(Math.min(1, Math.max(0, x.current / safeDistance)));
	const labelOpacity = $derived(
		dragProgress <= 0.35
			? 1 - (dragProgress / 0.35) * 0.25
			: dragProgress >= 0.65
				? 0
				: 0.75 - ((dragProgress - 0.35) / 0.3) * 0.75
	);

	function moveTo(target: number) {
		if (reduce.current) {
			void x.set(target, { instant: true });
			return;
		}
		x.target = target;
	}

	function reset() {
		completedRef = false;
		completed = false;
		moveTo(0);
	}

	function complete() {
		if (completedRef || maxDistance === 0) return;
		completedRef = true;
		completed = true;
		moveTo(maxDistance);
		onComplete?.();
		if (resetTimer) clearTimeout(resetTimer);
		resetTimer = setTimeout(reset, resetDelay);
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		complete();
	}

	let dragStartX = 0;
	function onPointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		if (completed) return;
		dragging = true;
		dragStartX = event.clientX;
		event.currentTarget.setPointerCapture?.(event.pointerId);
	}
	function onPointerMove(event: PointerEvent) {
		if (!dragging || completed) return;
		const next = event.clientX - dragStartX;
		x.target = Math.min(Math.max(next, 0), maxDistance);
	}
	function onPointerUp() {
		if (!dragging) return;
		dragging = false;
		if (completed) return;
		if (x.target >= maxDistance * threshold) complete();
		else moveTo(0);
	}
</script>

<div
	bind:this={trackEl}
	class={cn(
		'relative h-16 w-72 overflow-hidden rounded-[22px] bg-muted p-1',
		'ring-1 ring-primary/10',
		// The track only carries the label — the slide starts on the thumb,
		// which suppresses selection for the whole gesture on its own.
		TOUCH_GESTURE_CONTENT_CLASS,
		className
	)}
	{...rest}
>
	<span
		aria-hidden="true"
		class={cn('absolute inset-0 origin-left bg-primary will-change-transform', fillClass)}
		style="transform: scaleX({dragProgress});"
	></span>

	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 grid place-items-center pl-10 text-sm font-medium text-foreground"
		style="opacity: {labelOpacity};"
	>
		{@render children?.()}
	</span>

	<span
		aria-live="polite"
		class="pointer-events-none absolute inset-0 grid place-items-center text-sm font-medium text-primary-foreground"
		style="opacity: {completed ? 1 : 0}; transition: opacity {reduce.current ? 0 : 150}ms {EASE_OUT_CSS};"
	>
		{#if completed}
			{#if typeof completeLabel === 'string'}{completeLabel}
			{:else if typeof completeLabel === 'function'}{@render completeLabel()}
			{:else}{t('complete')}{/if}
		{/if}
	</span>

	<button
		bind:this={thumbEl}
		type="button"
		aria-label={thumbLabel ?? t('thumbLabel')}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		onkeydown={handleKeyDown}
		class={cn(
			'relative z-10 grid size-14 touch-none place-items-center rounded-[18px] bg-primary text-primary-foreground shadow-sm',
			TOUCH_GESTURE_CLASS,
			'cursor-grab outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			completed && 'cursor-default bg-background text-foreground',
			thumbClass
		)}
		style="transform: translateX({x.current}px) scale({pressScale.current});"
	>
		<svg viewBox="0 0 24 24" aria-hidden="true" class="size-5">
			<path
				d={morphIconPath(dragProgress)}
				fill="none"
				stroke="currentColor"
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
			/>
		</svg>
	</button>
</div>
