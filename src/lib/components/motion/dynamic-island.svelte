<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DynamicIslandContextValue {
		view: string | null;
	}

	export const DYNAMIC_ISLAND_KEY = 'beui-dynamic-island';

	export interface DynamicIslandProps {
		/** Active view id. `null` shows the compact pill. */
		view: string | null;
		/** Compact pill content, shown when no view is active. */
		compact?: Snippet;
		/** DynamicIslandView elements. */
		children?: Snippet;
		/** Classes merged onto the island shell. */
		class?: string;
	}

	// Shell physics in Apple's duration/bounce form (0.8s / 0.2): one long
	// perceptual glide with barely-there bounce, identical in both directions.
	// The shell animates real width/height (not transforms), so slots are never
	// scale-distorted. Svelte's Spring works in a 0..1 per-frame model, so the
	// pair below is the same physics converted: ω = 2π/0.8 per second,
	// ζ ≈ 0.46 for 20% overshoot, k = (ω/60)², c = 2ζ(ω/60).
	const SHELL_SPRING = { stiffness: 0.0171, damping: 0.119 };
	// Content gets a touch more life than the shell (0.8s / 0.35 bounce).
	const CONTENT_SPRING = { stiffness: 0.0171, damping: 0.083 };

	// Constant radius - never animated. The browser clamps it to half the shell
	// height, so the pill-to-rounded-rect morph falls out of the resize for free
	// with zero chance of corner glitches.
	const RADIUS = 32;

	// iPhone pill dimensions. Also the shell's pre-measure target: if the first
	// render already has a view active, the shell blooms from the pill instead
	// of rendering expanded with no animation.
	const PILL_WIDTH = 126;
	const PILL_HEIGHT = 37;
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		view = $bindable(),
		compact,
		children,
		class: className
	}: DynamicIslandProps = $props();

	const reduce = useReducedMotion();
	const expanded = $derived(view !== null);

	const ctx = $state<DynamicIslandContextValue>(untrack(() => ({ view })));
	$effect(() => {
		ctx.view = view;
	});
	setContext(DYNAMIC_ISLAND_KEY, ctx);

	// The sizer wraps the active content at its natural size; the shell springs
	// toward it. Measured synchronously in an effect (before the first
	// interaction can beat a ResizeObserver) and watched from then on.
	let sizerEl = $state<HTMLDivElement | null>(null);
	let size = $state<{ width: number; height: number } | null>(null);

	$effect(() => {
		const el = sizerEl;
		if (!el) return;
		const measure = () => {
			const next = { width: el.offsetWidth, height: el.offsetHeight };
			if (size?.width !== next.width || size?.height !== next.height) size = next;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	const widthSpring = new Spring(PILL_WIDTH, { ...SHELL_SPRING });
	const heightSpring = new Spring(PILL_HEIGHT, { ...SHELL_SPRING });

	$effect(() => {
		const target = size ?? { width: PILL_WIDTH, height: PILL_HEIGHT };
		if (reduce.current) {
			void widthSpring.set(target.width, { instant: true });
			void heightSpring.set(target.height, { instant: true });
			return;
		}
		widthSpring.target = target.width;
		heightSpring.target = target.height;
	});

	// The compact slot enters on the content spring and is sucked up into the
	// pill on exit (fast ease-out tween) before the shrinking shell can clip
	// it. It stays mounted, absolutely positioned, while it exits so the sizer
	// only measures the entering view.
	const enterSpring = new Spring(untrack(() => (view === null ? 1 : 0)), { ...CONTENT_SPRING });
	const fade = new Tween(untrack(() => (view === null ? 1 : 0)), { duration: 150, easing: easeOut });
	const exitProg = new Tween(1, { duration: 80, easing: easeOut });
	let compactMounted = $state(untrack(() => view === null && compact !== undefined));

	let prevExpanded = untrack(() => expanded);
	$effect(() => {
		const isExp = expanded;
		if (isExp === prevExpanded) return;
		prevExpanded = isExp;
		if (!isExp) {
			compactMounted = true;
			if (reduce.current) {
				void fade.set(1, { duration: 150, easing: easeOut });
			} else {
				void enterSpring.set(untrack(() => exitProg.current), { instant: true });
				enterSpring.target = 1;
			}
			return;
		}
		// Exiting: capture the enter spring where it is, then tween out.
		if (reduce.current) void fade.set(0, { duration: 100, easing: easeOut });
		void exitProg.set(untrack(() => enterSpring.current), { duration: 0 });
		void exitProg.set(0, { duration: reduce.current ? 100 : 80, easing: easeOut });
		const timer = setTimeout(() => (compactMounted = false), 120);
		return () => clearTimeout(timer);
	});

	const enterStyle = $derived.by(() => {
		const p = enterSpring.current;
		if (reduce.current) return `opacity: ${fade.current};`;
		return `opacity: ${Math.min(1, Math.max(0, p))}; transform: translateY(${(1 - p) * -8}px) scale(${0.9 + 0.1 * p}); filter: blur(${Math.max(0, (1 - p) * 5)}px);`;
	});
	const exitStyle = $derived.by(() => {
		const p = exitProg.current;
		if (reduce.current) return `opacity: ${p};`;
		return `opacity: ${p}; transform: translateY(${-(1 - p) * 6}px) scale(${0.9 + 0.1 * p}); filter: blur(0px);`;
	});
	// The compact slot is showing while it is the live content; once expanded
	// it exits and the exit pose takes over.
	const compactStyle = $derived(expanded ? exitStyle : enterStyle);
</script>

<div
	role="status"
	aria-live="polite"
	style="border-radius: {RADIUS}px; width: {widthSpring.current}px; height: {heightSpring.current}px;"
	class={cn(
		'relative inline-flex items-start justify-center overflow-hidden',
		'bg-foreground text-background shadow-2xl',
		className
	)}
>
	<!-- w-max keeps this at the natural size of the active content; the shell
	     springs toward it. items-start on the shell pins content to the top
	     edge while it springs, so expansion reads as unfurling downward out
	     of the pill. -->
	<div bind:this={sizerEl} class="relative w-max">
		{#if compactMounted && compact}
			<div
				aria-hidden={expanded || undefined}
				style="{compactStyle} transform-origin: top center;"
				class={cn(
					'flex items-center justify-center',
					'min-h-[37px] min-w-[126px] gap-2 px-4 py-1.5 text-xs font-medium',
					expanded && 'absolute left-0 top-0'
				)}
			>
				{@render compact()}
			</div>
		{/if}
		{@render children?.()}
	</div>
</div>
