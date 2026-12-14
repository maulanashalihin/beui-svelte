<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const pullToRefreshMessages = {
		pulling: 'Pull to refresh',
		release: 'Release to refresh',
		refreshing: 'Refreshing',
		label: 'Refreshable content'
	};

	export type PullToRefreshMessages = typeof pullToRefreshMessages;

	export type PullToRefreshStatus = 'idle' | 'pulling' | 'ready' | 'refreshing';

	export interface PullToRefreshProps {
		/** Runs after the user pulls beyond the threshold and releases. */
		onRefresh: () => void | Promise<void>;
		children?: Snippet;
		/** Keeps the indicator active while an externally managed refresh runs. Default false */
		refreshing?: boolean;
		/** Turns off the pull gesture. Default: false */
		disabled?: boolean;
		/** Resisted pull distance in pixels required to refresh. Default 76 */
		threshold?: number;
		/** Maximum resisted pull distance in pixels. Default 132 */
		maxPull?: number;
		/** Content offset in pixels while refreshing. Default 68 */
		holdDistance?: number;
		/** Indicator content while pulling, short of the threshold. Default: "Pull to refresh" */
		pullingLabel?: Snippet;
		/** Indicator content once past the threshold. Default: "Release to refresh" */
		releaseLabel?: Snippet;
		/** Indicator content while refreshing. Default: "Refreshing" */
		refreshingLabel?: Snippet;
		/** Accessible name for the scroll region. Default: "Refreshable content" */
		'aria-label'?: string;
		/** Override any built-in string. */
		labels?: Partial<PullToRefreshMessages>;
		/** Classes merged onto the scroll container. */
		class?: string;
		/** Classes merged onto the element that wraps the children and moves with the pull. */
		contentClass?: string;
		/** Classes merged onto the indicator at the top. */
		indicatorClass?: string;
	}

	type Gesture = {
		active: boolean;
		startX: number;
		startY: number;
		pointerId: number | null;
	};

	const EMPTY_GESTURE: Gesture = { active: false, startX: 0, startY: 0, pointerId: null };

	function resistedDistance(distance: number, maxPull: number) {
		return maxPull * (1 - Math.exp(-Math.max(0, distance) / maxPull));
	}

	function clamp01(n: number) {
		return Math.min(1, Math.max(0, n));
	}

	/** Piecewise-linear map, clamped at both ends (motion's `useTransform`). */
	function mapRange(value: number, points: number[], outputs: number[]) {
		if (value <= points[0]) return outputs[0];
		for (let i = 1; i < points.length; i++) {
			if (value <= points[i]) {
				const t = (value - points[i - 1]) / (points[i] - points[i - 1]);
				return outputs[i - 1] + (outputs[i] - outputs[i - 1]) * t;
			}
		}
		return outputs[outputs.length - 1];
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, TOUCH_GESTURE_CONTENT_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		onRefresh,
		children,
		refreshing = false,
		disabled = false,
		threshold = 76,
		maxPull = 132,
		holdDistance = 68,
		pullingLabel,
		releaseLabel,
		refreshingLabel,
		'aria-label': ariaLabel,
		labels,
		class: className,
		contentClass,
		indicatorClass
	}: PullToRefreshProps = $props();

	const t = useMessages('pullToRefresh', pullToRefreshMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);

	const pullThreshold = $derived(Math.max(24, threshold));
	const pullLimit = $derived(Math.max(maxPull, pullThreshold + 24));
	const restingDistance = $derived(Math.min(Math.max(0, holdDistance), pullThreshold));

	let rootEl = $state<HTMLElement | null>(null);
	let status = $state<PullToRefreshStatus>('idle');
	let internalRefreshing = $state(false);
	const isRefreshing = $derived(refreshing || internalRefreshing);

	let gesture = { ...EMPTY_GESTURE };

	// The pull offset. Drags write it instantly; releases settle on a tween
	// with beUI's ease-out (React springs the settle with SPRING_PANEL).
	const yTween = new Tween(0, { duration: 0, easing: easeOut });

	const progress = $derived(clamp01(yTween.current / pullThreshold));
	const indicatorOpacity = $derived(mapRange(yTween.current, [0, 10, pullThreshold], [0, 0.45, 1]));
	const indicatorScale = $derived(mapRange(yTween.current, [0, pullThreshold], [0.86, 1]));

	// Buddy transforms, all driven by pull progress.
	const buddyLift = $derived(mapRange(progress, [0, 1], [-7, 0]));
	const buddyTilt = $derived(mapRange(progress, [0, 1], [-10, 0]));
	const buddyStretch = $derived(mapRange(progress, [0, 0.55, 1], [0.68, 1.1, 0.92]));
	const buddyReady = $derived(status === 'ready');
	const buddyRefreshing = $derived(status === 'refreshing');

	function setStatus(next: PullToRefreshStatus) {
		if (status !== next) status = next;
	}

	function settle(target: number) {
		if (reduce) {
			yTween.set(target, { duration: 0 });
			return;
		}
		yTween.set(target, { duration: 400, easing: easeOut });
	}

	function updatePull(distance: number) {
		if (disabled || isRefreshing) return;
		const next = resistedDistance(distance, pullLimit);
		yTween.set(next, { duration: 0 });
		setStatus(next >= pullThreshold ? 'ready' : 'pulling');
	}

	async function runRefresh() {
		if (disabled || isRefreshing) return;
		internalRefreshing = true;
		setStatus('refreshing');
		settle(restingDistance);
		try {
			await onRefresh();
		} finally {
			internalRefreshing = false;
			// A synchronous refresh can resolve before the temporary internal
			// state commits, so release here instead of relying only on the effect.
			if (!refreshing) {
				setStatus('idle');
				settle(0);
			}
		}
	}

	function finishPull() {
		const shouldRefresh = yTween.current >= pullThreshold && !disabled && !isRefreshing;
		gesture = { ...EMPTY_GESTURE };
		if (shouldRefresh) {
			void runRefresh();
			return;
		}
		setStatus('idle');
		settle(0);
	}

	$effect(() => {
		if (isRefreshing) {
			setStatus('refreshing');
			settle(restingDistance);
			return;
		}
		if (status === 'refreshing') {
			setStatus('idle');
			settle(0);
		}
	});

	// Native touch listeners, bound non-passively so touchmove can block the
	// page scroll a passive handler cannot (React does the same).
	$effect(() => {
		const root = rootEl;
		if (!root) return;
		const onTouchStart = (event: TouchEvent) => {
			if (event.touches.length !== 1 || root.scrollTop > 0 || disabled || isRefreshing) return;
			const touch = event.touches[0];
			if (!touch) return;
			gesture = {
				active: true,
				startX: touch.clientX,
				startY: touch.clientY,
				pointerId: null
			};
		};
		const onTouchMove = (event: TouchEvent) => {
			const touch = event.touches[0];
			if (!gesture.active || !touch) return;
			const deltaX = touch.clientX - gesture.startX;
			const deltaY = touch.clientY - gesture.startY;
			if (root.scrollTop > 0 || deltaY < 0) {
				gesture = { ...EMPTY_GESTURE };
				return;
			}
			if (Math.abs(deltaX) > deltaY) return;
			event.preventDefault();
			updatePull(deltaY);
		};
		const onTouchEnd = () => {
			if (gesture.active) finishPull();
		};
		root.addEventListener('touchstart', onTouchStart, { passive: true });
		root.addEventListener('touchmove', onTouchMove, { passive: false });
		root.addEventListener('touchend', onTouchEnd);
		root.addEventListener('touchcancel', onTouchEnd);
		return () => {
			root.removeEventListener('touchstart', onTouchStart);
			root.removeEventListener('touchmove', onTouchMove);
			root.removeEventListener('touchend', onTouchEnd);
			root.removeEventListener('touchcancel', onTouchEnd);
		};
	});

	const labelText = $derived(
		status === 'refreshing'
			? t('refreshing')
			: status === 'ready'
				? t('release')
				: t('pulling')
	);
	const labelSnippet = $derived(
		status === 'refreshing' ? refreshingLabel : status === 'ready' ? releaseLabel : pullingLabel
	);
</script>

<section
	bind:this={rootEl}
	aria-label={ariaLabel ?? t('label')}
	aria-busy={isRefreshing}
	data-state={status}
	data-disabled={disabled || undefined}
	onpointerdown={(event) => {
		// Everything but touch: a finger is driven by the native listeners
		// above, which can preventDefault the page scroll. A pen fires no
		// touch events at all, so this is its only route.
		if (
			event.pointerType === 'touch' ||
			event.button !== 0 ||
			event.currentTarget.scrollTop > 0 ||
			disabled ||
			isRefreshing
		) {
			return;
		}
		capturePointer(event.currentTarget, event.pointerId);
		gesture = {
			active: true,
			startX: event.clientX,
			startY: event.clientY,
			pointerId: event.pointerId
		};
	}}
	onpointermove={(event) => {
		if (!gesture.active || gesture.pointerId !== event.pointerId) return;
		const deltaX = event.clientX - gesture.startX;
		const deltaY = event.clientY - gesture.startY;
		if (deltaY < 0 || Math.abs(deltaX) > deltaY) return;
		event.preventDefault();
		updatePull(deltaY);
	}}
	onpointerup={(event) => {
		if (gesture.pointerId === event.pointerId) finishPull();
	}}
	onpointercancel={(event) => {
		if (gesture.pointerId === event.pointerId) finishPull();
	}}
	class={cn(
		'relative w-full overflow-y-auto overscroll-contain bg-background',
		// No `touch-none` here - this element is the scroller, and the pull
		// only takes over once the content is already at the top. The callout
		// has to be off from the first frame though: iOS decides on it while
		// the finger is still resting, long before the pull is recognised.
		TOUCH_GESTURE_CONTENT_CLASS,
		status === 'pulling' || status === 'ready' ? 'cursor-grabbing select-none' : 'cursor-grab',
		(disabled || isRefreshing) && 'cursor-default',
		className
	)}
>
	<div
		aria-live="polite"
		aria-atomic="true"
		style="opacity: {indicatorOpacity}; transform: scale({reduce ? 1 : indicatorScale});"
		class={cn(
			'pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[4.25rem] flex-col items-center justify-center gap-0.5 bg-gradient-to-b from-background via-background/95 to-transparent text-[11px] font-medium text-muted-foreground',
			indicatorClass
		)}
	>
		<!-- The buddy: a small face that orbits while refreshing, calms under
		     reduced motion, and peeks up as the pull progresses. -->
		<span
			class="block h-9 w-9 origin-bottom"
			style={reduce
				? ''
				: `transform: translateY(${buddyLift}px) rotate(${buddyTilt}deg) scaleY(${buddyStretch});`}
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 36 36"
				class="h-full w-full overflow-visible transition-transform duration-200"
				class:ptr-calm={buddyRefreshing && reduce}
				style="transform: scale({buddyRefreshing || reduce ? 1 : buddyReady ? 1.08 : 1});"
			>
				<g
					class="transition-opacity duration-150"
					class:ptr-orbit={buddyRefreshing && !reduce}
					style="transform-origin: 18px 18px; transform: rotate({buddyRefreshing || reduce
						? 0
						: buddyReady
							? 0
							: -35}deg); opacity: {buddyReady || buddyRefreshing ? 1 : 0};"
				>
					<path
						d="M18 2.5a15.5 15.5 0 0 1 12.7 6.6"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
						class="text-muted-foreground"
					/>
					<circle cx="31.3" cy="10.2" r="2.2" class="fill-foreground" />
				</g>

				<rect x="7" y="7" width="22" height="22" rx="9" class="fill-foreground" />

				<g
					style="transform-origin: 18px 16px; transform: scaleY({buddyRefreshing && !reduce
						? 1
						: buddyReady
							? 1.18
							: 1});"
					class:ptr-blink={buddyRefreshing && !reduce}
				>
					<circle cx="14.2" cy="16" r="1.45" class="fill-background" />
					<circle cx="21.8" cy="16" r="1.45" class="fill-background" />
				</g>

				<path
					d="M14.5 21h7"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					class="text-background transition-opacity duration-150"
					style="opacity: {buddyReady || buddyRefreshing ? 0 : 1};"
				/>
				<path
					d="M14 20.5c1 2.4 7 2.4 8 0"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					class="text-background transition-opacity duration-150"
					style="opacity: {buddyReady ? 1 : 0};"
				/>
				<circle
					cx="18"
					cy="21"
					r="1.6"
					class="fill-background transition-opacity duration-150"
					style="opacity: {buddyRefreshing ? 1 : 0};"
				/>
			</svg>
		</span>
		<span class="relative h-4 min-w-24 text-center">
			{#key status}
				<span
					class="absolute inset-x-0 whitespace-nowrap"
					in:fly={{ y: reduce ? 0 : 3, duration: 160, easing: easeOut }}
					out:fly={{ y: reduce ? 0 : -3, duration: 160, easing: easeOut }}
				>
					{#if labelSnippet}
						{@render labelSnippet()}
					{:else}
						{labelText}
					{/if}
				</span>
			{/key}
		</span>
	</div>

	<div
		style={reduce ? '' : `transform: translateY(${yTween.current}px);`}
		class={cn('relative z-10 min-h-full bg-inherit will-change-transform', contentClass)}
	>
		{@render children?.()}
	</div>
</section>

<style>
	/* A compact repeating rhythm for the buddy while refreshing, rather than a
	   settling spring: a small orbit and blink that read as activity. */
	@keyframes ptr-orbit {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes ptr-blink {
		0%,
		100% {
			transform: scaleY(1);
		}
		45% {
			transform: scaleY(1);
		}
		60% {
			transform: scaleY(0.15);
		}
		75% {
			transform: scaleY(1);
		}
	}
	@keyframes ptr-calm {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}
	.ptr-orbit {
		animation: ptr-orbit 0.9s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	.ptr-blink {
		animation: ptr-blink 0.9s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	.ptr-calm {
		animation: ptr-calm 1.2s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
</style>
