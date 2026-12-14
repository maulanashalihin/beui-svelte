<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const cylinderCarouselMessages = {
		roleDescription: 'carousel'
	};

	export type CylinderCarouselMessages = typeof cylinderCarouselMessages;

	export interface CylinderCarouselProps {
		/**
		 * One slide per index, receiving `{ index }`. Svelte snippets cannot be
		 * counted or mapped the way React children can, so `itemCount` says how
		 * many slides the snippet renders.
		 */
		children?: Snippet<[{ index: number }]>;
		/** How many slides `children` renders. */
		itemCount: number;
		/** Max item box size in px (square) at full size, i.e. at the container
		 * edge. Balls shrink below this automatically so the row keeps breathing
		 * room in narrow containers. Default 200 */
		itemSize?: number;
		/** How many item slots span the container width. Default 5 */
		visibleItems?: number;
		/** "concave" (default): inside of the cylinder - center ball smallest and
		 * dipped, growing toward the edges. "convex": outside of the cylinder -
		 * center ball biggest and raised, shrinking toward the edges. */
		variant?: 'concave' | 'convex';
		/** Scale of the smallest ball (center for concave, edges for convex);
		 * the biggest reaches 1. Default 0.55 */
		minScale?: number;
		/** Items rolled per item-width dragged - above 1 the wall outruns the
		 * pointer, which reads as a lighter, freer roll. Default 1.5 */
		dragSpeed?: number;
		/** Curve depth in px: for concave, how far the edge balls ride above the
		 * center one (valley); for convex, how far below (arch). 0 = flat line.
		 * Defaults to 35% of the item size. */
		arc?: number;
		/** Snap to the nearest item when the roll settles. Default true */
		snap?: boolean;
		/** Roll on its own until interacted with. Default false */
		autoRotate?: boolean;
		/** Auto-roll speed in items per second. Default 0.4 */
		autoRotateSpeed?: number;
		/** Zero-based index of the item centered at first. Default: 0 */
		defaultIndex?: number;
		/** Called with the zero-based index when a new item reaches the center. */
		onIndexChange?: (index: number) => void;
		/** Stage height in px. Defaults to `itemSize`. */
		height?: number;
		/** Override any built-in string. */
		labels?: Partial<CylinderCarouselMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Carousel-specific: a soft spring that receives the release velocity, so a
	// flick keeps rolling freely, drifts past the snap point and eases back.
	// Integrated by hand in a rAF loop (the wheel-picker precedent for custom
	// drum physics): svelte/motion's Spring clamps its coefficients to 0..1
	// per frame, which cannot express this slow, heavy roll or take a release
	// velocity in items per second.
	const GLIDE_STIFFNESS = 40;
	const GLIDE_DAMPING = 20;
	const GLIDE_MASS = 3;

	// How far a flick keeps rolling: projected items = release velocity * momentum.
	const FLICK_MOMENTUM = 0.45;
	const MAX_FLICK_ITEMS = 6;

	// The frame edge sits at this wall angle; how far the wall curves in frame.
	const THETA_EDGE = (72 * Math.PI) / 180;
	// Wall angle past which a ball is parked far off-stage (always hidden there).
	const THETA_CLAMP = (95 * Math.PI) / 180;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		children,
		itemCount: count,
		itemSize = 200,
		visibleItems = 5,
		variant = 'concave',
		minScale = 0.55,
		dragSpeed = 1.5,
		arc: arcProp,
		snap = true,
		autoRotate = false,
		autoRotateSpeed = 0.4,
		defaultIndex = 0,
		onIndexChange,
		height,
		labels,
		class: className
	}: CylinderCarouselProps = $props();

	const t = useMessages('cylinderCarousel', cylinderCarouselMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);

	let stageEl = $state<HTMLDivElement | null>(null);
	let width = $state(0);

	$effect(() => {
		const el = stageEl;
		if (!el) return;
		const ro = new ResizeObserver(([entry]) => {
			width = entry.contentRect.width;
		});
		ro.observe(el);
		return () => ro.disconnect();
	});

	// Geometry: sized so `visibleItems` balls sit fully in frame and the next
	// one out on each side straddles the container edge, half visible. The
	// resting row's diameters may take at most ~65% of the stage - the rest is
	// air between balls plus the half-visible ball on each edge; `itemSize`
	// only caps the result.
	const geo = $derived.by(() => {
		const stageWidth = width || 800;
		const halfWidth = stageWidth / 2;
		const edgeOffset = (visibleItems + 1) / 2;
		const convex = variant === 'convex';
		let scaleSum = 0;
		for (let i = 0; i < visibleItems; i++) {
			const tt = Math.abs(i - (visibleItems - 1) / 2) / edgeOffset;
			scaleSum += convex ? 1 - (1 - minScale) * tt : minScale + (1 - minScale) * tt;
		}
		const size = Math.min(itemSize, (stageWidth * 0.65) / scaleSum);
		const gap = stageWidth / (visibleItems + 1);
		const arcVal = arcProp ?? size * 0.35;
		// Perspective constants. The ball one slot past the frame edge sits at
		// wall angle THETA_EDGE with its center right on the container edge -
		// scale 1, half of it in view; k falls out of the requested minScale
		// (clamped so the projection stays monotonic up to THETA_CLAMP).
		const alpha = THETA_EDGE / edgeOffset;
		const k = Math.max(0.2, (minScale - Math.cos(THETA_EDGE)) / (1 - minScale));
		const projection = (halfWidth * (Math.cos(THETA_EDGE) + k)) / Math.sin(THETA_EDGE);
		return { stageWidth, halfWidth, edgeOffset, convex, size, gap, arcVal, alpha, k, projection };
	});

	// scroll is in item units (continuous). Drags write it 1:1 so the wall
	// sticks to the pointer; releases hand the pointer velocity to the soft
	// spring above so the roll glides on and settles free.
	let scrollPos = untrack(() => defaultIndex);
	let indexRef = untrack(() => defaultIndex);
	let dragging = false;
	let hovering = false;
	let springing = false;
	let velocity = 0; // items per second, carried through the spring
	let springTo = 0;
	let raf = 0;
	let lastTickAt = 0;

	$effect(() => {
		if (count === 0) return;
		const idx = ((Math.round(scrollPos) % count) + count) % count;
		if (idx !== indexRef) {
			indexRef = idx;
			onIndexChange?.(idx);
		}
	});

	function stopLoop() {
		cancelAnimationFrame(raf);
		raf = 0;
		springing = false;
	}

	function wander(now: number) {
		const dt = Math.min(0.05, Math.max(0, (now - lastTickAt) / 1000));
		lastTickAt = now;
		if (springing) {
			const accel =
				(-GLIDE_STIFFNESS * (scrollPos - springTo) - GLIDE_DAMPING * velocity) / GLIDE_MASS;
			velocity += accel * dt;
			scrollPos += velocity * dt;
			if (Math.abs(scrollPos - springTo) < 0.001 && Math.abs(velocity) < 0.005) {
				scrollPos = springTo;
				velocity = 0;
				springing = false;
			}
		} else if (autoRotate && !reduce && !dragging && !hovering && count > 0) {
			scrollPos += autoRotateSpeed * dt;
		}
		if (springing || (autoRotate && !reduce && count > 0)) {
			raf = requestAnimationFrame(wander);
		} else {
			raf = 0;
		}
	}

	function ensureLoop() {
		if (raf) return;
		lastTickAt = performance.now();
		raf = requestAnimationFrame(wander);
	}

	// Spring toward `to`, carrying `carryVelocity` (items/s) through so motion
	// never steps - the roll leaves the finger at finger speed.
	function glideTo(to: number, carryVelocity: number) {
		velocity = carryVelocity;
		if (reduce) {
			springing = false;
			scrollPos = to;
			return;
		}
		springTo = to;
		springing = true;
		ensureLoop();
	}

	function settle(v: number) {
		const projected =
			scrollPos + Math.max(-MAX_FLICK_ITEMS, Math.min(MAX_FLICK_ITEMS, v * FLICK_MOMENTUM));
		glideTo(snap ? Math.round(projected) : projected, v);
	}

	function rollBy(dir: number) {
		glideTo(Math.round(scrollPos) + dir, velocity);
	}

	const drag = { startX: 0, startScroll: 0, lastX: 0, lastT: 0, prevX: 0, prevT: 0 };

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLElement }) {
		event.preventDefault();
		stopLoop();
		dragging = true;
		capturePointer(event.currentTarget, event.pointerId);
		const now = performance.now();
		drag.startX = event.clientX;
		drag.startScroll = scrollPos;
		drag.lastX = event.clientX;
		drag.lastT = now;
		drag.prevX = event.clientX;
		drag.prevT = now;
	}

	function onPointerMove(event: PointerEvent) {
		if (!dragging) return;
		scrollPos = drag.startScroll - ((event.clientX - drag.startX) * dragSpeed) / geo.gap;
		drag.prevX = drag.lastX;
		drag.prevT = drag.lastT;
		drag.lastX = event.clientX;
		drag.lastT = performance.now();
	}

	function onPointerUp(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!dragging) return;
		dragging = false;
		releasePointer(event.currentTarget, event.pointerId);
		const dt = drag.lastT - drag.prevT;
		const vpx = dt > 0 ? (drag.lastX - drag.prevX) / dt : 0; // px per ms
		settle((-vpx * dragSpeed * 1000) / geo.gap); // items per second
	}

	// Wheel velocity, sampled like the drag's so the settle after a wheel
	// pause still carries the roll's speed (React reads its MotionValue's).
	let wheelPrevPos = 0;
	let wheelPrevAt = 0;
	let wheelSettleTimer: ReturnType<typeof setTimeout> | null = null;

	function onWheel(event: WheelEvent) {
		stopLoop();
		const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
		const now = performance.now();
		wheelPrevPos = scrollPos;
		wheelPrevAt = now;
		scrollPos += delta / geo.gap;
		if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
		wheelSettleTimer = setTimeout(() => {
			const dt = (performance.now() - wheelPrevAt) / 1000;
			settle(dt > 0 ? (scrollPos - wheelPrevPos) / dt : 0);
		}, 140);
	}

	function onKeyDown(event: KeyboardEvent) {
		if (event.key === 'ArrowRight') {
			event.preventDefault();
			rollBy(1);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			rollBy(-1);
		}
	}

	// Auto-rotate (re)starts with its props; keyboard/drag stops are plain flags
	// the loop already reads.
	$effect(() => {
		void autoRotate;
		void autoRotateSpeed;
		void reduce;
		if (count > 0) ensureLoop();
	});

	$effect(() => {
		return () => {
			cancelAnimationFrame(raf);
			if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
		};
	});

	// One ball on the cylinder wall, through a single perspective projection:
	// the ball sits at wall angle θ, so horizontal position, size and height
	// share one 1/(cosθ + k) depth term. Center = far wall: smallest, highest,
	// moving slowest; edges = nearest: full size, level, moving fastest.
	function ballStyle(index: number) {
		const { convex, gap, alpha, k, projection, edgeOffset, arcVal, halfWidth, size } = geo;
		if (count === 0) return '';
		// Nearest wrapped offset so items loop around continuously.
		let o = index - scrollPos;
		o -= Math.round(o / count) * count;
		// Concave spacing follows the interior perspective (slow, tight center);
		// convex pairs its big center balls with uniform spacing.
		let x: number;
		if (convex) {
			x = o * gap;
		} else {
			const th = Math.max(-THETA_CLAMP, Math.min(THETA_CLAMP, o * alpha));
			x = (projection * Math.sin(th)) / (Math.cos(th) + k);
		}
		// Linear in wall angle, not in depth: every step is visibly bigger than
		// the last - growing outward (concave) or inward (convex).
		const tt = Math.min(Math.abs(o) / edgeOffset, THETA_CLAMP / THETA_EDGE);
		const scale = convex ? 1 - (1 - minScale) * tt : minScale + (1 - minScale) * tt;
		// Parabola centered on the stage - valley for concave, arch for convex -
		// deliberately unclamped: a ball keeps following the same curve as it
		// crosses the edge, so entries never pop.
		const t2 = x / halfWidth;
		const valley = arcVal * (0.5 - t2 * t2);
		const y = convex ? -valley : valley;
		// Fully off-stage balls stop painting (matters for canvas/shader children).
		const visibility = Math.abs(x) > halfWidth + size ? 'hidden' : 'visible';
		return `transform: translate(${x}px, ${y}px) scale(${scale}); visibility: ${visibility}; width: ${size}px; height: ${size}px; margin-left: ${-size / 2}px; margin-top: ${-size / 2}px;`;
	}

	const stageHeight = $derived(height ?? geo.size);
	const indices = $derived(Array.from({ length: Math.max(0, count) }, (_, i) => i));
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={stageEl}
	role="application"
	aria-roledescription={t('roleDescription')}
	tabindex={0}
	onkeydown={onKeyDown}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
	onwheel={onWheel}
	onpointerenter={() => {
		hovering = true;
	}}
	onpointerleave={() => {
		hovering = false;
	}}
	class={cn(
		// clip-path, not overflow: it also clips the GPU-composited balls
		'relative w-full touch-none outline-none [clip-path:inset(0)]',
		// The stage drives the roll from the press itself, so iOS must not
		// claim the same touch for its callout or a slide drag.
		TOUCH_GESTURE_CLASS,
		'cursor-grab active:cursor-grabbing',
		'focus-visible:ring-2 focus-visible:ring-foreground/20',
		className
	)}
	style="height: {stageHeight}px;"
>
	{#each indices as i (i)}
		<div class="absolute top-1/2 left-1/2" style={ballStyle(i)}>
			{@render children?.({ index: i })}
		</div>
	{/each}
</div>
