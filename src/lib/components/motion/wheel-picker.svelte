<script lang="ts" module>
	export type WheelPickerOption = string | { label: string; value: string };

	export interface WheelPickerProps {
		/** Rows on the wheel, as strings or label and value pairs. */
		options: WheelPickerOption[];
		/** The selected value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. */
		defaultValue?: string;
		/** Called with the new value whenever another row reaches the center, including mid-drag. */
		onValueChange?: (value: string) => void;
		/** Rows visible through the window, odd. More = flatter curve. Default 5. */
		visibleCount?: number;
		/** Row height in px. Default 36. */
		itemHeight?: number;
		/** Blocks dragging, scrolling and keys, and dims the wheel. Default: false */
		disabled?: boolean;
		/** Play a short tick each time the selected value changes. Default false. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Accessible name for the wheel. */
		'aria-label'?: string;
	}

	const DEG = Math.PI / 180;
	// Physics constants, tuned for an iOS-like flick rather than reused from the
	// shared spring tokens: the wheel coasts in whole-row units and springs to an
	// integer detent, which a layout spring can't express cleanly.
	const DECELERATION = 0.00042; // rows per ms², how fast a flick bleeds off (lower = freer)
	const MAX_VELOCITY = 0.18; // rows per ms, caps a hard fling
	const VELOCITY_WINDOW = 90; // ms of recent drag to average a release velocity over
	const WHEEL_SENS = 0.012; // rows per pixel of wheel delta
	const WHEEL_SETTLE = 110; // ms of wheel idle before snapping to a row
	const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
	// Overshoots the target by a few percent then settles — the little spring
	// bounce as a row snaps home. `BACK` sets how far it drifts past.
	const BACK = 1.35;
	const easeOutBack = (p: number) => 1 + (BACK + 1) * (p - 1) ** 3 + BACK * (p - 1) ** 2;

	const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

	function optionValue(option: WheelPickerOption) {
		return typeof option === 'string' ? option : option.value;
	}
	function optionLabel(option: WheelPickerOption) {
		return typeof option === 'string' ? option : option.label;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { createTickPlayer } from '../../tick-sound';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		options,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		visibleCount = 5,
		itemHeight = 36,
		disabled = false,
		sound = false,
		class: className,
		'aria-label': ariaLabel
	}: WheelPickerProps = $props();

	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const last = $derived(options.length - 1);

	const indexOf = (v: string | undefined) => {
		const i = options.findIndex((o) => optionValue(o) === v);
		return i < 0 ? 0 : i;
	};

	let internal = $state<string | undefined>(untrack(() => defaultValue ?? valueProp));
	const currentValue = $derived(valueProp === undefined ? internal : valueProp);
	let grabbing = $state(false);

	// Cylinder geometry. Each row spans `itemAngle`; `radius` seats the rows on
	// the drum; rows past `hideBeyond` sit behind the horizon and are dropped.
	const geometry = $derived.by(() => {
		const rowsEachSide = Math.max(1, Math.floor(visibleCount / 2));
		const cutoff = rowsEachSide + 1;
		const angle = 90 / cutoff;
		const r = itemHeight / Math.tan(angle * DEG);
		return {
			itemAngle: angle,
			radius: r,
			hideBeyond: cutoff,
			height: Math.round(2 * r * Math.sin(rowsEachSide * angle * DEG) + itemHeight)
		};
	});
	const height = $derived(geometry.height);

	let containerEl = $state<HTMLDivElement | null>(null);
	let drumEl = $state<HTMLUListElement | null>(null);
	let bandEl = $state<HTMLUListElement | null>(null);
	// Scroll position measured in rows (a float index). One source of truth for
	// both layers: the drum rotates by `itemAngle·scroll`.
	let scrollPos = untrack(() => indexOf(currentValue));
	let raf = 0;
	let emitted = untrack(() => currentValue);
	let tickPlayer: ReturnType<typeof createTickPlayer> | null = null;
	let lastTick = untrack(() => indexOf(currentValue));

	function paint(s: number) {
		const { radius, itemAngle, hideBeyond } = geometry;
		for (const list of [drumEl, bandEl]) {
			if (!list) continue;
			list.style.transform = `translateZ(${-radius}px) rotateX(${itemAngle * s}deg)`;
			for (const node of Array.from(list.children)) {
				const li = node as HTMLElement;
				const i = Number(li.dataset.index);
				const want = Math.abs(i - s) > hideBeyond ? 'hidden' : 'visible';
				// Write only on change — an unconditional write every frame thrashes
				// style recalc and is what made the drag feel draggy on mobile.
				if (li.style.visibility !== want) li.style.visibility = want;
			}
		}
	}

	function getPlayer() {
		if (!tickPlayer) tickPlayer = createTickPlayer();
		return tickPlayer;
	}

	function emit(i: number) {
		const v = optionValue(options[clamp(i, 0, last)]);
		if (v === emitted) return;
		emitted = v;
		// Reduced motion has no drum/glide path to tick from — it's a click
		// straight into emit, so the tick lives here instead.
		if (sound && reduce) getPlayer().play();
		if (valueProp === undefined) internal = v;
		else valueProp = v;
		onValueChange?.(v);
	}

	// Drum path: fires a tick whenever the nearest row changes.
	function maybeTick(pos: number) {
		const row = clamp(Math.round(pos), 0, last);
		if (!sound || reduce) {
			lastTick = row;
			return;
		}
		if (row === lastTick) return;
		lastTick = row;
		getPlayer().play();
	}

	function stop() {
		cancelAnimationFrame(raf);
	}

	// Ease `scrollPos` from where it is to an integer detent over `duration`.
	function glide(to: number, duration: number, ease: (p: number) => number = easeOutCubic) {
		stop();
		const from = scrollPos;
		const dist = to - from;
		if (!dist || duration <= 0) {
			scrollPos = to;
			paint(to);
			maybeTick(to);
			emit(to);
			return;
		}
		const start = performance.now();
		const tick = (now: number) => {
			const p = (now - start) / duration;
			if (p >= 1) {
				scrollPos = to;
				paint(to);
				maybeTick(to);
				emit(to);
				return;
			}
			scrollPos = from + dist * ease(p);
			paint(scrollPos);
			maybeTick(scrollPos);
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
	}

	function fling(velocity: number) {
		const from = scrollPos;
		if (from < 0 || from > last) {
			glide(clamp(Math.round(from), 0, last), 260); // rubber-band back
			return;
		}
		const dir = Math.sign(velocity);
		const coast = (velocity * velocity) / (2 * DECELERATION) * dir;
		const to = clamp(Math.round(from + coast), 0, last);
		const duration = clamp(Math.sqrt(Math.abs(to - from)) * 300 + 240, 280, 1700);
		glide(to, duration, easeOutBack);
	}

	function stepBy(by: number) {
		glide(clamp(Math.round(scrollPos) + by, 0, last), 300, easeOutBack);
	}

	// Drag: track recent points for a release velocity; rubber-band past the ends.
	let drag: { y: number; scroll: number; pts: [number, number][] } | null = null;
	let dragFrame = 0;
	let latestY = 0;

	function beginDrag(y: number) {
		stop();
		if (sound) getPlayer().prepare();
		grabbing = true;
		drag = { y, scroll: scrollPos, pts: [[y, performance.now()]] };
	}

	function moveDrag(y: number) {
		const d = drag;
		if (!d) return;
		latestY = y;
		d.pts.push([y, performance.now()]);
		if (d.pts.length > 8) d.pts.shift();
		if (dragFrame) return;
		dragFrame = requestAnimationFrame(() => {
			dragFrame = 0;
			const dd = drag;
			if (!dd) return;
			let next = dd.scroll + (dd.y - latestY) / itemHeight;
			if (next < 0) next *= 0.3;
			else if (next > last) next = last + (next - last) * 0.3;
			scrollPos = next;
			paint(next);
			maybeTick(next);
			emit(Math.round(clamp(next, 0, last)));
		});
	}

	function endDrag() {
		const d = drag;
		if (!d) return;
		if (dragFrame) {
			cancelAnimationFrame(dragFrame);
			dragFrame = 0;
		}
		drag = null;
		grabbing = false;
		const pts = d.pts;
		let v = 0;
		if (pts.length > 1) {
			const latest = pts[pts.length - 1];
			let ref = pts[0];
			for (const p of pts) {
				if (latest[1] - p[1] <= VELOCITY_WINDOW) {
					ref = p;
					break;
				}
			}
			const dt = latest[1] - ref[1];
			if (dt > 0) {
				const raw = ((ref[0] - latest[0]) / itemHeight) * (1 / dt);
				v = clamp(raw, -MAX_VELOCITY, MAX_VELOCITY);
			}
		}
		fling(v);
	}

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled || reduce || event.pointerType === 'touch') return;
		beginDrag(event.clientY);
		capturePointer(event.currentTarget, event.pointerId);
	}
	function onPointerMove(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		moveDrag(event.clientY);
	}
	function onPointerUp(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerType === 'touch') return;
		releasePointer(event.currentTarget, event.pointerId);
		endDrag();
	}

	let wheelSnap: ReturnType<typeof setTimeout> | null = null;
	function onWheelNative(event: WheelEvent) {
		if (disabled || reduce) return;
		event.preventDefault();
		if (sound) getPlayer().prepare();
		stop();
		const px = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
		const next = clamp(scrollPos + px * WHEEL_SENS, 0, last);
		scrollPos = next;
		paint(next);
		maybeTick(next);
		emit(Math.round(next));
		if (wheelSnap) clearTimeout(wheelSnap);
		wheelSnap = setTimeout(() => {
			glide(clamp(Math.round(scrollPos), 0, last), 240, easeOutBack);
		}, WHEEL_SETTLE);
	}

	function onKeyDown(event: KeyboardEvent) {
		if (disabled) return;
		const at = Math.round(scrollPos);
		const map: Record<string, number> = {
			ArrowUp: -1,
			ArrowDown: 1,
			Home: -at,
			End: last - at
		};
		if (event.key in map) {
			event.preventDefault();
			if (sound) getPlayer().prepare();
			stepBy(map[event.key]);
		}
	}

	// Paint the starting frame, and follow controlled/value changes from outside
	// unless a gesture is mid-flight.
	$effect(() => {
		if (reduce) return;
		// first paint after mount
		paint(scrollPos);
	});
	$effect(() => {
		if (drag || reduce) return;
		const target = indexOf(currentValue);
		emitted = currentValue;
		if (Math.abs(Math.round(scrollPos) - target) < 0.001) {
			paint(scrollPos);
			return;
		}
		glide(target, 260);
	});

	$effect(() => {
		return () => {
			cancelAnimationFrame(raf);
			cancelAnimationFrame(dragFrame);
			if (wheelSnap) clearTimeout(wheelSnap);
			tickPlayer?.dispose();
		};
	});

	// Native touch + wheel listeners, bound non-passively so touchmove and wheel
	// can block the page from scrolling while the wheel spins.
	$effect(() => {
		const el = containerEl;
		if (!el || reduce || disabled) return;
		const onStart = (e: TouchEvent) => {
			const t = e.touches[0];
			if (t) beginDrag(t.clientY);
		};
		const onMove = (e: TouchEvent) => {
			const t = e.touches[0];
			if (!t || !drag) return;
			e.preventDefault();
			moveDrag(t.clientY);
		};
		const onEnd = () => endDrag();
		el.addEventListener('touchstart', onStart, { passive: true });
		el.addEventListener('touchmove', onMove, { passive: false });
		el.addEventListener('touchend', onEnd);
		el.addEventListener('touchcancel', onEnd);
		el.addEventListener('wheel', onWheelNative, { passive: false });
		return () => {
			el.removeEventListener('touchstart', onStart);
			el.removeEventListener('touchmove', onMove);
			el.removeEventListener('touchend', onEnd);
			el.removeEventListener('touchcancel', onEnd);
			el.removeEventListener('wheel', onWheelNative);
		};
	});

	const maskFade =
		'[mask-image:linear-gradient(to_bottom,transparent,#000_22%,#000_78%,transparent)]';

	const selectedIndex = $derived(indexOf(currentValue));
	const selectedOption = $derived(options[selectedIndex]);
	const selectedLabel = $derived(selectedOption ? optionLabel(selectedOption) : undefined);
</script>

{#if reduce}
	{@const pad = (height - itemHeight) / 2}
	<div
		class={cn(
			'relative overflow-hidden rounded-2xl border border-border bg-card',
			disabled && 'pointer-events-none opacity-50',
			className
		)}
		style="height: {height}px;"
	>
		<div
			class="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 border-y border-border bg-foreground/[0.04]"
			style="height: {itemHeight}px;"
		></div>
		<!-- Reduced motion: a plain list of buttons, the chosen one pressed. -->
		<ul
			aria-label={ariaLabel}
			class={cn(
				'h-full snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden',
				maskFade
			)}
			style="padding-top: {pad}px; padding-bottom: {pad}px;"
		>
			{#each options as option (optionValue(option))}
				{@const v = optionValue(option)}
				<li class="snap-center">
					<button
						type="button"
						disabled={disabled}
						aria-pressed={v === currentValue}
						onclick={() => emit(options.indexOf(option))}
						class={cn(
							'flex w-full items-center justify-center font-medium',
							v === currentValue ? 'text-foreground' : 'text-muted-foreground'
						)}
						style="height: {itemHeight}px;"
					>
						{optionLabel(option)}
					</button>
				</li>
			{/each}
		</ul>
	</div>
{:else}
	<!-- A spinbutton, not a listbox: the drawn rows are decoration, and one value
		is chosen by stepping, so assistive tech hears the current row as the
		value and arrows step it. -->
	<div
		bind:this={containerEl}
		role="spinbutton"
		aria-label={ariaLabel}
		aria-valuemin={1}
		aria-valuemax={options.length}
		aria-valuenow={selectedIndex + 1}
		aria-valuetext={selectedLabel}
		aria-disabled={disabled || undefined}
		tabindex={disabled ? -1 : 0}
		onkeydown={onKeyDown}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		class={cn(
			'relative touch-none overflow-hidden rounded-2xl border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-foreground/20',
			// The drum owns the whole gesture; iOS must not open its callout or
			// start a drag out of the same press and cancel ours.
			TOUCH_GESTURE_CLASS,
			grabbing ? 'cursor-grabbing' : 'cursor-grab',
			disabled && 'pointer-events-none opacity-50',
			maskFade,
			className
		)}
		style="height: {height}px; perspective: 1000px;"
	>
		<!-- Curved drum of dimmed rows. -->
		<ul
			bind:this={drumEl}
			aria-hidden="true"
			class="absolute inset-x-0 top-1/2 m-0 h-0 list-none p-0 [backface-visibility:hidden] [transform-style:preserve-3d] [will-change:transform]"
		>
			{#each options as option, i (optionValue(option))}
				<li
					data-index={i}
					class="absolute inset-x-0 flex items-center justify-center font-medium text-muted-foreground"
					style="top: {-itemHeight / 2}px; height: {itemHeight}px; transform: rotateX({-geometry.itemAngle * i}deg) translateZ({geometry.radius}px);"
				>
					{optionLabel(option)}
				</li>
			{/each}
		</ul>

		<!-- Center band: the very same drum, clipped to one row and drawn crisp. -->
		<div
			class="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 overflow-hidden rounded-md bg-foreground/[0.04]"
			style="height: {itemHeight}px; perspective: 1000px;"
		>
			<ul
				bind:this={bandEl}
				aria-hidden="true"
				class="absolute inset-x-0 top-1/2 m-0 h-0 list-none p-0 [backface-visibility:hidden] [transform-style:preserve-3d] [will-change:transform]"
			>
				{#each options as option, i (optionValue(option))}
					<li
						data-index={i}
						class="absolute inset-x-0 flex items-center justify-center font-medium text-foreground"
						style="top: {-itemHeight / 2}px; height: {itemHeight}px; transform: rotateX({-geometry.itemAngle * i}deg) translateZ({geometry.radius}px);"
					>
						{optionLabel(option)}
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}
