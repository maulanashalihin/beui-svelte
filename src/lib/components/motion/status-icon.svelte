<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export type StatusIconStatus = 'idle' | 'syncing' | 'success' | 'warning' | 'error';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const statusIconMessages = {
		idle: 'Idle',
		syncing: 'Syncing',
		success: 'Done',
		warning: 'Needs attention',
		error: 'Failed'
	};

	export type StatusIconMessages = typeof statusIconMessages;

	export interface StatusIconProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Which state to show. The icon morphs from one state to the next. Default: "idle" */
		status?: StatusIconStatus;
		/** Width and height in px. Default: 20 */
		size?: number;
		/** Hides the icon from assistive technology, for when nearby text already says the status. Default: false */
		decorative?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<StatusIconMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const COLOR: Record<StatusIconStatus, string> = {
		idle: 'text-muted-foreground/45',
		syncing: 'text-foreground',
		success: 'text-emerald-500',
		warning: 'text-amber-500',
		error: 'text-rose-500'
	};

	// The arc turns like a wheel: syncing spins it up to a steady speed, and when
	// the work settles it coasts on with the speed it had and eases to a stop.
	const SPEED = 420; // degrees per second at full spin
	const COAST_S = 0.42;
	const ARC_SHORT = 0.16;
	const ARC_LONG = 0.62;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';
	import { SPRING_SWAP } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		status = 'idle',
		size = 20,
		decorative = false,
		labels,
		class: className,
		...rest
	}: StatusIconProps = $props();

	const t = useMessages('statusIcon', statusIconMessages, () => labels);
	const reduce = useReducedMotion();

	const easeInOut = cubicBezier(0.77, 0, 0.175, 1);
	// easeOutQuad whose starting slope (2) makes the hand-off from the wheel seamless.
	const coastEase = cubicBezier(0.5, 1, 0.89, 1);

	const syncing = $derived(status === 'syncing');
	const settled = $derived(status === 'success' || status === 'warning' || status === 'error');

	const initialSettled = untrack(() => status === 'success' || status === 'warning' || status === 'error');
	const initialSyncing = untrack(() => status === 'syncing');

	let angle = $state(0);
	let arcLength = $state(initialSettled ? 1 : ARC_SHORT);

	const speedTween = new Tween(0, { duration: 400, easing: easeOut });
	const arcOpacity = new Tween(initialSyncing || initialSettled ? 1 : 0, {
		duration: 140,
		easing: easeOut
	});

	// Manual wheel state, stepped every frame so every change starts from
	// where the arc really is and how fast it is really turning.
	let spinning = false;
	let lastVelocity = 0;
	let coasting = false;
	let coastFrom = 0;
	let coastDist = 0;
	let coastStart = 0;
	let session = 0;

	type LengthAnim =
		| { kind: 'static' }
		| { kind: 'open'; from: number; start: number; session: number }
		| { kind: 'breath'; from: number; to: number; legStart: number }
		| { kind: 'close'; from: number; start: number };
	let lengthAnim: LengthAnim = { kind: 'static' };

	function coast(now: number) {
		const velocity = spinning ? speedTween.current : coasting ? lastVelocity : 0;
		spinning = false;
		speedTween.set(0, { duration: 0 });
		if (velocity <= 0) {
			coasting = false;
			return;
		}
		coastFrom = angle;
		coastDist = (velocity * COAST_S) / 2;
		coastStart = now;
		coasting = true;
	}

	$effect(() => {
		let raf = 0;
		let lastNow = performance.now();
		let prevAngle = 0;
		const loop = (now: number) => {
			const dt = Math.min(now - lastNow, 50);
			lastNow = now;
			if (spinning && !reduce.current) {
				angle += (speedTween.current * dt) / 1000;
			} else if (coasting && !reduce.current) {
				const p = Math.min((now - coastStart) / (COAST_S * 1000), 1);
				angle = coastFrom + coastDist * coastEase(p);
				if (p >= 1) coasting = false;
			}
			if (dt > 0) {
				const v = ((angle - prevAngle) / dt) * 1000;
				lastVelocity = lastVelocity * 0.7 + v * 0.3;
			}
			prevAngle = angle;

			const anim = lengthAnim;
			if (anim.kind === 'open') {
				const p = Math.min((now - anim.start) / 300, 1);
				arcLength = anim.from + (ARC_SHORT - anim.from) * easeOut(p);
				if (p >= 1 && anim.session === session) {
					lengthAnim = { kind: 'breath', from: ARC_SHORT, to: ARC_LONG, legStart: now };
				}
			} else if (anim.kind === 'breath') {
				let p = (now - anim.legStart) / 1400;
				if (p >= 1) {
					lengthAnim = { kind: 'breath', from: anim.to, to: anim.from, legStart: now };
					p = 0;
				}
				const cur = lengthAnim;
				if (cur.kind === 'breath') {
					arcLength = cur.from + (cur.to - cur.from) * easeInOut(Math.min(p, 1));
				}
			} else if (anim.kind === 'close') {
				const p = Math.min((now - anim.start) / 500, 1);
				arcLength = anim.from + (1 - anim.from) * easeOut(p);
				if (p >= 1) lengthAnim = { kind: 'static' };
			}
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});

	$effect(() => {
		const isSyncing = syncing;
		const isSettled = settled;
		const isReduce = reduce.current;
		const mySession = ++session;
		const now = performance.now();
		if (isSyncing) {
			arcOpacity.set(1, { duration: isReduce ? 0 : 140, easing: easeOut });
			if (isReduce) {
				spinning = false;
				coasting = false;
				lengthAnim = { kind: 'static' };
				arcLength = 0.3;
				return;
			}
			coasting = false;
			if (!spinning) {
				speedTween.set(SPEED, { duration: 400, easing: easeOut });
			}
			spinning = true;
			lengthAnim = { kind: 'open', from: arcLength, start: now, session: mySession };
		} else if (isSettled) {
			arcOpacity.set(1, { duration: isReduce ? 0 : 140, easing: easeOut });
			if (isReduce) {
				spinning = false;
				coasting = false;
				lengthAnim = { kind: 'static' };
				arcLength = 1;
				return;
			}
			coast(now);
			lengthAnim = { kind: 'close', from: arcLength, start: now };
		} else {
			arcOpacity.set(0, { duration: isReduce ? 0 : 140, easing: easeOut });
			if (!isReduce) coast(now);
			else {
				spinning = false;
				coasting = false;
			}
		}
	});

	// Idle ring, fill, and marks.
	const idleOpacity = new Tween(untrack(() => status) === 'idle' ? 0.9 : 0, {
		duration: 140,
		easing: easeOut
	});
	const fillScale = new Spring(initialSettled ? 1 : 0.6, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	const fillOpacity = new Tween(initialSettled ? 1 : 0, { duration: 150, easing: easeOut });

	function makeMark(shownInitially: boolean) {
		return {
			draw: new Tween(shownInitially ? 1 : 0, { duration: 240, easing: easeOut }),
			opacity: new Tween(shownInitially ? 1 : 0, { duration: 240, easing: easeOut })
		};
	}
	const checkMark = makeMark(untrack(() => status) === 'success');
	const warnBar = makeMark(untrack(() => status) === 'warning');
	const warnDot = makeMark(untrack(() => status) === 'warning');
	const crossMark = makeMark(untrack(() => status) === 'error');

	let fillTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const isSettled = settled;
		const isIdle = status === 'idle';
		const isReduce = reduce.current;
		idleOpacity.set(isIdle ? 0.9 : 0, { duration: 140, easing: easeOut });
		clearTimeout(fillTimer);
		if (isSettled) {
			if (isReduce) {
				fillOpacity.set(1, { duration: 150 });
				fillScale.set(1, { instant: true });
			} else {
				fillTimer = setTimeout(() => {
					fillScale.target = 1;
				}, 100);
				fillOpacity.set(1, { duration: 150, delay: 100, easing: easeOut });
			}
		} else {
			fillScale.target = 0.6;
			fillOpacity.set(0, { duration: 140, easing: easeOut });
		}
		return () => clearTimeout(fillTimer);
	});

	function driveMark(mark: { draw: Tween<number>; opacity: Tween<number> }, shown: boolean, isReduce: boolean) {
		if (isReduce) {
			mark.draw.set(shown ? 1 : 0, { duration: 0 });
			mark.opacity.set(shown ? 1 : 0, { duration: 120, easing: easeOut });
		} else if (shown) {
			mark.draw.set(1, { duration: 240, delay: 180, easing: easeOut });
			mark.opacity.set(1, { duration: 240, delay: 180, easing: easeOut });
		} else {
			mark.draw.set(0, { duration: 140, easing: easeOut });
			mark.opacity.set(0, { duration: 140, easing: easeOut });
		}
	}

	$effect(() => {
		const isReduce = reduce.current;
		driveMark(checkMark, status === 'success', isReduce);
		driveMark(warnBar, status === 'warning', isReduce);
		driveMark(warnDot, status === 'warning', isReduce);
		driveMark(crossMark, status === 'error', isReduce);
	});
</script>

{#snippet markPath(d: string, mark: { draw: Tween<number>; opacity: Tween<number> }, width: string)}
	<path
		d={d}
		stroke="white"
		stroke-width={width}
		stroke-linecap="round"
		stroke-linejoin="round"
		pathLength="100"
		style="stroke-dasharray: 100; stroke-dashoffset: {100 * (1 - mark.draw.current)}; opacity: {mark.opacity.current};"
	/>
{/snippet}

{#snippet icon()}
	<!-- The arc gets an svg of its own and turns as a whole, round the true centre. -->
	<svg
		aria-hidden="true"
		viewBox="0 0 24 24"
		fill="none"
		class="col-start-1 row-start-1 size-full overflow-visible"
		style="transform: rotate({angle}deg);"
	>
		<circle
			cx="12"
			cy="12"
			r="9.5"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			transform="rotate(-90 12 12)"
			pathLength="1"
			style="stroke-dasharray: 1; stroke-dashoffset: {1 - arcLength}; opacity: {arcOpacity.current};"
		/>
	</svg>
	<svg
		aria-hidden="true"
		viewBox="0 0 24 24"
		fill="none"
		class="col-start-1 row-start-1 size-full overflow-visible"
	>
		<!-- Idle: a faint ring. -->
		<circle
			cx="12"
			cy="12"
			r="9.5"
			stroke="currentColor"
			stroke-width="2"
			style="opacity: {idleOpacity.current};"
		/>
		<!-- The fill: pops in once the ring has closed, from the icon's centre. -->
		<circle
			cx="12"
			cy="12"
			r="10.5"
			fill="currentColor"
			style="transform-box: fill-box; transform-origin: center; transform: scale({fillScale.current}); opacity: {fillOpacity.current};"
		/>
		<!-- Marks, drawn in white on the fill. -->
		{@render markPath('M7.8 12.3l2.8 2.8 5.6-5.8', checkMark, '2.2')}
		{@render markPath('M12 7.4v5.2', warnBar, '2.2')}
		{@render markPath('M12 16.3v.01', warnDot, '2.6')}
		{@render markPath('M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6', crossMark, '2.2')}
	</svg>
{/snippet}

{#if decorative}
	<span
		aria-hidden="true"
		data-status={status}
		class={cn(
			'inline-grid shrink-0 place-items-center transition-colors duration-200',
			COLOR[status],
			className
		)}
		style="width: {size}px; height: {size}px;"
		{...rest}
	>
		{@render icon()}
	</span>
{:else}
	<span
		role="img"
		aria-label={t(status)}
		data-status={status}
		class={cn(
			'inline-grid shrink-0 place-items-center transition-colors duration-200',
			COLOR[status],
			className
		)}
		style="width: {size}px; height: {size}px;"
		{...rest}
	>
		{@render icon()}
	</span>
{/if}
