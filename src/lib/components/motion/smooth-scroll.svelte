<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import type Lenis from 'lenis';
	import { useNativeScroll as useNativeScrollBase } from '../../hooks/use-native-scroll.svelte';

	// Lenis' own expo-out curve — the canonical smooth-scroll easing. Kept as a
	// named local fn (not a lib/ease token) because tokens are bezier control
	// points, while Lenis needs a (t) => number easing fn.
	const EASE_SCROLL = (t: number) => Math.min(1, 1.001 - 2 ** (-10 * t));

	export type ScrollTarget = number | string | HTMLElement;

	export type ScrollToOptions = {
		offset?: number;
		immediate?: boolean;
		duration?: number;
	};

	export interface SmoothScrollState {
		scrollY: number;
		progress: number;
		velocity: number;
	}

	export type SmoothScrollApi = {
		/** Underlying Lenis instance, or null on the reduced-motion / native path. */
		lenis: Lenis | null;
		/** Current scroll offset in px. */
		scrollY: { readonly current: number };
		/** Scroll position as 0..1 of the scrollable height. */
		progress: { readonly current: number };
		/** Signed scroll velocity (px/frame); drives velocity-based effects. */
		velocity: { readonly current: number };
		/** Programmatic smooth scroll. Respects reduced motion (jumps instantly). */
		scrollTo: (target: ScrollTarget, options?: ScrollToOptions) => void;
	};

	export const SMOOTH_SCROLL_KEY = 'beui-smooth-scroll';

	/**
	 * Read the page's smooth-scroll state. Inside <SmoothScroll> it returns the
	 * shared state; outside it falls back to a native window scroll listener so
	 * scroll-driven components still work without the provider.
	 */
	export function useSmoothScroll(): SmoothScrollApi {
		const ctx = getContext<SmoothScrollApi>(SMOOTH_SCROLL_KEY);
		const fallback = ctx ? null : useNativeScrollApi();
		return ctx ?? (fallback as SmoothScrollApi);
	}

	function useNativeScrollApi(): SmoothScrollApi {
		const state = useNativeScrollBase(() => window);
		return {
			lenis: null,
			scrollY: state.scrollY,
			progress: state.progress,
			velocity: state.velocity,
			scrollTo: (target, options) => {
				window.scrollTo({
					top: resolveTop(target, window, options?.offset),
					behavior: options?.immediate ? 'auto' : 'smooth'
				});
			}
		};
	}

	type ScrollSource = Window | HTMLElement;

	function readMetrics(target: ScrollSource) {
		if (target instanceof Window) {
			const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
			return { y: window.scrollY, max };
		}
		return {
			y: target.scrollTop,
			max: Math.max(0, target.scrollHeight - target.clientHeight)
		};
	}

	function resolveTop(target: ScrollTarget, source: ScrollSource, offset = 0): number {
		if (typeof target === 'number') return target + offset;
		if (source instanceof Window) {
			const el = typeof target === 'string' ? document.querySelector(target) : target;
			if (!el) return window.scrollY;
			return el.getBoundingClientRect().top + window.scrollY + offset;
		}
		const el = typeof target === 'string' ? source.querySelector(target) : target;
		if (!(el instanceof HTMLElement)) return source.scrollTop;
		return el.offsetTop + offset;
	}

	export interface SmoothScrollProps {
		/** Drive the page (window) when true, or a contained scroll area when false. */
		root?: boolean;
		/** Smoothing factor; lower is smoother and heavier. */
		lerp?: number;
		/** Wheel / programmatic ease duration in seconds. */
		duration?: number;
		/** Scroll axis that gets smoothed. Default: "vertical" */
		orientation?: 'vertical' | 'horizontal';
		/** Wheel scroll speed multiplier. */
		wheelMultiplier?: number;
		/** Smooth touch scrolling. Off by default — native momentum is good on mobile. */
		touch?: boolean;
		/** Classes merged onto the wrapper element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import LenisImpl from 'lenis';
	import { onDestroy, setContext } from 'svelte';
	import { useNativeScroll } from '../../hooks/use-native-scroll.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		root = true,
		lerp = 0.1,
		duration = 1.2,
		orientation = 'vertical',
		wheelMultiplier = 1,
		touch = false,
		class: className
	}: SmoothScrollProps = $props();

	const reduce = useReducedMotion();
	let wrapperEl = $state<HTMLDivElement | null>(null);
	let lenisInstance = $state<Lenis | null>(null);

	const scrollState = $state<SmoothScrollState>({ scrollY: 0, progress: 0, velocity: 0 });

	function nativeSource(): ScrollSource | null {
		return root ? window : wrapperEl;
	}

	const nativeState = useNativeScroll(() => (reduce.current ? nativeSource() : null));

	function syncFromNative() {
		scrollState.scrollY = nativeState.scrollY.current;
		scrollState.progress = nativeState.progress.current;
		scrollState.velocity = nativeState.velocity.current;
	}

	function scrollTo(target: ScrollTarget, options?: ScrollToOptions) {
		const lenis = lenisInstance;
		if (lenis && !reduce.current) {
			lenis.scrollTo(target, {
				offset: options?.offset,
				duration: options?.duration,
				immediate: options?.immediate
			});
			return;
		}
		const source = nativeSource() ?? window;
		const behavior = reduce.current || options?.immediate ? 'auto' : 'smooth';
		const top = resolveTop(target, source, options?.offset);
		source.scrollTo({ top, behavior });
	}

	const api: SmoothScrollApi = {
		get lenis() {
			return lenisInstance;
		},
		scrollY: {
			get current() {
				return reduce.current ? nativeState.scrollY.current : scrollState.scrollY;
			}
		},
		progress: {
			get current() {
				return reduce.current ? nativeState.progress.current : scrollState.progress;
			}
		},
		velocity: {
			get current() {
				return reduce.current ? nativeState.velocity.current : scrollState.velocity;
			}
		},
		scrollTo
	};
	setContext(SMOOTH_SCROLL_KEY, api);

	$effect(() => {
		if (reduce.current) return;
		const target = root ? window : wrapperEl;
		if (!target) return;
		const lenis = new LenisImpl({
			lerp,
			duration,
			orientation,
			wheelMultiplier,
			smoothWheel: true,
			syncTouch: touch,
			easing: EASE_SCROLL,
			autoRaf: true,
			...(root ? {} : { wrapper: target as HTMLElement })
		});
		lenisInstance = lenis;
		const onScroll = (instance: Lenis) => {
			scrollState.scrollY = instance.scroll;
			scrollState.progress = instance.progress;
			scrollState.velocity = instance.velocity;
		};
		lenis.on('scroll', onScroll);
		return () => {
			lenis.off('scroll', onScroll);
			lenis.destroy();
			lenisInstance = null;
		};
	});
</script>

{#if root}
	{@render children?.()}
{:else}
	<div bind:this={wrapperEl} class={cn(className)}>
		{@render children?.()}
	</div>
{/if}
