<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export const DOCK_KEY = 'beui-dock';

	export interface DockContextValue {
		/** Size of each item in px, set on the Dock. */
		size: number;
		/** Peak scale of a magnified item (1 = no magnification). */
		magnification: number;
		/** Whether items magnify near the cursor. */
		magnify: boolean;
		/** Latest pointer x over the dock (clientX), or null once it leaves. */
		mouseX: number | null;
		/** The element of the active item, so the root can place the shared pill. */
		activeEl: HTMLElement | null;
	}

	export interface DockProps {
		children?: Snippet;
		/** Size of each item in px. Default: 44 */
		size?: number;
		/**
		 * Magnify items near the cursor (macOS-style), gated behind hover-capable
		 * pointers and disabled under reduced motion. Default: true
		 */
		magnify?: boolean;
		/** Peak scale of the item directly under the cursor. Default: 1.45 */
		magnification?: number;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { setContext, untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		size = 44,
		magnify = true,
		magnification = 1.45,
		class: className
	}: DockProps = $props();

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	let rootEl = $state<HTMLDivElement | null>(null);

	const ctx = $state<DockContextValue>(
		untrack(() => ({
			size,
			magnification,
			magnify,
			mouseX: null,
			activeEl: null
		}))
	);
	$effect(() => {
		ctx.size = size;
		ctx.magnification = magnification;
		ctx.magnify = magnify;
	});
	setContext(DOCK_KEY, ctx);

	// Pointer tracking is rAF-throttled: at most one context write per frame,
	// however many pointermove events the browser fires in between.
	$effect(() => {
		const root = rootEl;
		if (!root) return;
		let raf = 0;
		let pendingX: number | null = null;
		const onMove = (event: PointerEvent) => {
			pendingX = event.clientX;
			if (raf) return;
			raf = requestAnimationFrame(() => {
				raf = 0;
				if (pendingX !== null && canHover.current) ctx.mouseX = pendingX;
				pendingX = null;
			});
		};
		const onLeave = () => {
			if (raf) cancelAnimationFrame(raf);
			raf = 0;
			pendingX = null;
			ctx.mouseX = null;
		};
		root.addEventListener('pointermove', onMove);
		root.addEventListener('pointerleave', onLeave);
		return () => {
			root.removeEventListener('pointermove', onMove);
			root.removeEventListener('pointerleave', onLeave);
			if (raf) cancelAnimationFrame(raf);
		};
	});

	// Shared active pill: springs (folded SPRING_LAYOUT) between items, like
	// the pagination/page pill in tabs-list and pagination.
	const pillOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const pillX = new Spring(0, pillOpts);
	const pillY = new Spring(0, pillOpts);
	const pillW = new Spring(0, pillOpts);
	const pillH = new Spring(0, pillOpts);
	let pillReady = $state(false);

	function measurePill() {
		const root = rootEl;
		const target = ctx.activeEl;
		if (!root || !target) return;
		const x = target.offsetLeft + 2;
		const y = target.offsetTop + 2;
		const w = Math.max(0, target.offsetWidth - 4);
		const h = Math.max(0, target.offsetHeight - 4);
		if (untrack(() => pillReady) === false || reduce.current) {
			void pillX.set(x, { instant: true });
			void pillY.set(y, { instant: true });
			void pillW.set(w, { instant: true });
			void pillH.set(h, { instant: true });
		} else {
			pillX.target = x;
			pillY.target = y;
			pillW.target = w;
			pillH.target = h;
		}
		pillReady = true;
	}

	$effect(() => {
		const root = rootEl;
		const target = ctx.activeEl;
		void size;
		if (!root || !target) {
			pillReady = false;
			return;
		}
		measurePill();
		const observer = new ResizeObserver(() => measurePill());
		observer.observe(root);
		observer.observe(target);
		return () => observer.disconnect();
	});
</script>

<div
	bind:this={rootEl}
	class={cn(
		'relative inline-flex h-auto items-end gap-1.5 rounded-full border border-border bg-card/80 px-2 py-1 shadow-2xl backdrop-blur-xl',
		className
	)}
>
	{#if pillReady && ctx.activeEl}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute top-0 left-0 rounded-full bg-muted/60"
			style="width: {pillW.current}px; height: {pillH.current}px; transform: translate({pillX.current}px, {pillY.current}px);"
		></span>
	{/if}
	{@render children?.()}
</div>
