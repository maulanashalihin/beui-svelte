<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const swipeDeckMessages = {
		label: 'Card deck',
		card: 'Card {index} of {count}',
		left: 'Pass',
		right: 'Like',
		undo: 'Undo',
		swipedLeft: 'Passed on {label}',
		swipedRight: 'Liked {label}',
		restored: 'Brought back {label}',
		empty: 'No more cards'
	};

	export type SwipeDeckMessages = typeof swipeDeckMessages;

	export type SwipeDirection = 'left' | 'right';

	export interface SwipeDeckItem {
		/** Unique key for the card, also used in `value`. */
		id: string;
		/** Accessible name for the card, used in announcements such as "Liked {label}". */
		label: string;
	}

	export interface SwipeDeckDecision {
		/** The `id` of the swiped card. */
		id: string;
		/** Which way the card was swiped. */
		direction: SwipeDirection;
	}

	export interface SwipeDeckProps<T extends SwipeDeckItem> {
		/** Every card, top of the deck first. Swiped cards stay in the list and are skipped. */
		items: T[];
		/** The card's content. Fills the card frame. */
		renderCard: Snippet<[T]>;
		/** Swipes made so far, oldest first (`bind:value` for controlled use). */
		value?: SwipeDeckDecision[];
		/** Swipes already made when uncontrolled. Default: [] */
		defaultValue?: SwipeDeckDecision[];
		/** Called with every swipe made so far after a swipe or an undo. */
		onValueChange?: (value: SwipeDeckDecision[]) => void;
		/** Called with the card and direction when a card is swiped away. */
		onSwipe?: (item: T, direction: SwipeDirection) => void;
		/** Called with the card and the direction it had left in when an undo brings it back. */
		onUndo?: (item: T, direction: SwipeDirection) => void;
		/** Drag distance that swipes a card away on release (px). A fast flick needs less. Default: 110 */
		threshold?: number;
		/** Cards drawn in the stack, the top card included. Default: 3 */
		visible?: number;
		/** Show the pass, undo and like buttons under the deck. Default: true */
		controls?: boolean;
		/** Icon for the pass button. Default: an X icon */
		leftIcon?: Snippet;
		/** Icon for the like button. Default: a heart icon */
		rightIcon?: Snippet;
		/** Shown once every card is swiped. Default: the "No more cards" message */
		empty?: Snippet;
		/** Play a whoosh on each swipe and a lift on undo. Default: false */
		sound?: boolean;
		/** Accessible name for the deck. Default: "Card deck" */
		'aria-label'?: string;
		/** Override any built-in string. */
		labels?: Partial<SwipeDeckMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto each card frame. */
		cardClassName?: string;
	}

	const NONE: SwipeDeckDecision[] = [];
	// Each card behind the top one sits this much smaller and lower, so its
	// bottom edge peeks out under the card in front.
	const DEPTH_SCALE = 0.05;
	const DEPTH_OFFSET = 12;
	// Tilt follows the drag, about 7 degrees per 100px, up to a cap.
	const ROTATE_PER_PX = 0.07;
	const MAX_ROTATE = 20;
	// A flick counts as a swipe once it is this fast (px/s) and has moved
	// this far (px), so a fast drag across a short distance still throws the card.
	const FLICK_VELOCITY = 600;
	const FLICK_DISTANCE = 30;
	// A thrown card keeps its release speed: a soft spring aimed well past the
	// edge, faded out over EXIT_MS and removed then, so it never settles.
	const FLING = { stiffness: 180, damping: 30, mass: 0.6 } as const;
	const EXIT_MS = 300;
	// Far enough out that an undone card enters from beyond the deck's edge.
	const OFFSCREEN = 1.4;
	// The card body is elastic: the tilt trails the drag on an underdamped
	// spring, and the card shears against fast moves, so it wobbles when the
	// pointer stops or changes direction. About half critical damping.
	const WOBBLE = { stiffness: 260, damping: 12, mass: 0.6 } as const;
	// Drag speed (px/s) that reaches the full shear, and the shear there (deg).
	const SHEAR_SPEED = 1800;
	const MAX_SHEAR = 7;
	// A card let go early, or undone, springs home and overshoots once.
	const SPRING_BACK = { stiffness: 320, damping: 16, mass: 0.8 } as const;
	// Vertical drag rubber-bands: the card gives less the further it is pulled,
	// and never travels more than this (px).
	const MAX_LIFT = 90;
	const rubberBand = (value: number) =>
		Math.sign(value) * MAX_LIFT * (1 - 1 / (1 + (Math.abs(value) * 0.55) / MAX_LIFT));

	const poseScale = (depth: number) => 1 - depth * DEPTH_SCALE;
	const poseY = (depth: number) => depth * DEPTH_OFFSET;
	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, value));
</script>

<script lang="ts" generics="T extends SwipeDeckItem">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { Heart, RotateCcw, X } from 'lucide-svelte';
	import { easeOut } from '../../easing';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { liftSound } from '../../sounds/lift';
	import { swipeSound } from '../../sounds/swipe';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	let {
		items,
		renderCard,
		value: valueProp = $bindable(),
		defaultValue = NONE,
		onValueChange,
		onSwipe,
		onUndo,
		threshold = 110,
		visible = 3,
		controls = true,
		leftIcon,
		rightIcon,
		empty,
		sound = false,
		'aria-label': ariaLabel,
		labels,
		class: className,
		cardClassName
	}: SwipeDeckProps<T> = $props();

	const t = useMessages('swipeDeck', swipeDeckMessages, () => labels);
	const reduce = useReducedMotion();
	const playSwipe = useSound(swipeSound, { enabled: () => sound });
	const playUndo = useSound(liftSound, { enabled: () => sound });

	let internalDecisions = $state<SwipeDeckDecision[]>(untrack(() => defaultValue));
	const decisions = $derived(valueProp === undefined ? internalDecisions : valueProp);

	function setDecisions(next: SwipeDeckDecision[]) {
		if (valueProp === undefined) internalDecisions = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	const remaining = $derived.by(() => {
		const decided = new Set(decisions.map((decision) => decision.id));
		return items.filter((item) => !decided.has(item.id));
	});
	const topItem = $derived(remaining[0]);
	const shown = $derived(remaining.slice(0, Math.max(1, visible)));
	const lastDecision = $derived(decisions.at(-1));
	const lastItem = $derived(
		lastDecision ? items.find((item) => item.id === lastDecision.id) : undefined
	);
	const position = $derived(decisions.length + 1);

	const fold = (token: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: token.stiffness / token.mass,
		damping: token.damping / token.mass
	});
	const springBackOpts = fold(SPRING_BACK);
	const flingOpts = fold(FLING);
	const wobbleOpts = fold(WOBBLE);
	const layoutOpts = fold(SPRING_LAYOUT);
	const pressOpts = fold(SPRING_PRESS);

	type CardMotion = {
		x: Spring<number>;
		y: Spring<number>;
		opacity: Tween<number>;
		rotate: Spring<number>;
		skewX: Spring<number>;
	};
	const cardMotions = new Map<string, CardMotion>();
	const grabs = new Map<string, number>();
	const exits = new Map<string, { direction: SwipeDirection; vx: number; vy: number }>();
	const knownIds = new Set<string>();
	let seenInitial = false;

	function grabFor(id: string): number {
		return grabs.get(id) ?? 1;
	}

	function cardMotion(id: string): CardMotion {
		let motion = cardMotions.get(id);
		if (!motion) {
			motion = {
				x: new Spring(0, springBackOpts),
				y: new Spring(0, springBackOpts),
				opacity: new Tween(1, { duration: 200, easing: easeOut }),
				rotate: new Spring(0, wobbleOpts),
				skewX: new Spring(0, wobbleOpts)
			};
			cardMotions.set(id, motion);
		}
		return motion;
	}

	let deckEl = $state<HTMLDivElement | null>(null);
	let announcement = $state('');
	let restoring = $state<SwipeDeckDecision | null>(null);
	type LeavingEntry = { item: T; direction: SwipeDirection; timer: ReturnType<typeof setTimeout> };
	let leaving = $state<LeavingEntry[]>([]);

	// How far the top card has been dragged toward a swipe, 0 to 1. The cards
	// behind move forward by it.
	let lean = $state(0);
	// Depth the stack still has to travel after a swipe, sprung back to 0 so the
	// cards behind glide forward instead of jumping a slot.
	const catchUp = new Spring(0, layoutOpts);

	const pressSprings = new Map<string, Spring<number>>();
	function pressSpring(id: string): Spring<number> {
		let spring = pressSprings.get(id);
		if (!spring) {
			spring = new Spring(1, pressOpts);
			pressSprings.set(id, spring);
		}
		return spring;
	}

	function removeLeaving(id: string) {
		leaving = leaving.filter((entry) => entry.item.id !== id);
		cardMotions.delete(id);
		knownIds.delete(id);
	}

	function advanceStack(leaned: number) {
		const vis = Math.max(1, visible);
		const start = Math.max(untrack(() => catchUp.current) + leaned - 1, -vis);
		void catchUp.set(start, { instant: true });
		lean = 0;
		if (reduce.current) void catchUp.set(0, { instant: true });
		else catchUp.target = 0;
	}

	function startExit(item: T, direction: SwipeDirection, velocity?: { x: number; y: number }) {
		const motion = cardMotion(item.id);
		if (reduce.current) {
			void motion.opacity.set(0, { duration: 150, easing: easeOut });
			const timer = setTimeout(() => removeLeaving(item.id), 150);
			leaving = [...leaving, { item, direction, timer }];
			return;
		}
		const width = deckEl?.offsetWidth ?? 300;
		const sign = direction === 'right' ? 1 : -1;
		motion.x.stiffness = flingOpts.stiffness;
		motion.x.damping = flingOpts.damping;
		motion.y.stiffness = flingOpts.stiffness;
		motion.y.damping = flingOpts.damping;
		// A button press has no release speed: throw at a flick's speed with a
		// little lift, as a flicked card would leave.
		motion.x.target = sign * width * OFFSCREEN * 1.5;
		motion.y.target =
			motion.y.current + (velocity?.y ? velocity.y * 0.12 : -width * 0.08);
		void motion.opacity.set(0, { duration: 150, delay: 150, easing: easeOut });
		const timer = setTimeout(() => removeLeaving(item.id), EXIT_MS);
		leaving = [...leaving, { item, direction, timer }];
	}

	function swipe(direction: SwipeDirection, velocity?: { x: number; y: number }) {
		const top = topItem;
		if (!top) return;
		exits.set(top.id, { direction, vx: velocity?.x ?? 0, vy: velocity?.y ?? 0 });
		const leaned = lean;
		restoring = null;
		setDecisions([...decisions, { id: top.id, direction }]);
		announcement = t(direction === 'left' ? 'swipedLeft' : 'swipedRight', { label: top.label });
		playSwipe();
		onSwipe?.(top, direction);
		startExit(top, direction, velocity);
		advanceStack(leaned);
	}

	function undo() {
		const decision = lastDecision;
		const item = lastItem;
		if (!decision) return;
		exits.delete(decision.id);
		const leavingEntry = leaving.find((entry) => entry.item.id === decision.id);
		setDecisions(decisions.slice(0, -1));
		if (item) {
			announcement = t('restored', { label: item.label });
			onUndo?.(item, decision.direction);
		}
		playUndo();
		if (leavingEntry && item) {
			clearTimeout(leavingEntry.timer);
			leaving = leaving.filter((entry) => entry !== leavingEntry);
			const motion = cardMotion(item.id);
			motion.x.stiffness = springBackOpts.stiffness;
			motion.x.damping = springBackOpts.damping;
			motion.y.stiffness = springBackOpts.stiffness;
			motion.y.damping = springBackOpts.damping;
			motion.x.target = 0;
			motion.y.target = 0;
			void motion.opacity.set(1, { duration: 200, easing: easeOut });
			restoring = null;
		} else {
			cardMotions.delete(decision.id);
			knownIds.delete(decision.id);
			restoring = decision;
		}
	}

	// Entrance: an undone card flies back in from the side it left, and a card
	// joining the back of the stack fades in. The first paint never fades.
	$effect(() => {
		const currentShown = shown;
		const entered = restoring;
		untrack(() => {
			const firstPaint = !seenInitial;
			seenInitial = true;
			currentShown.forEach((item, depth) => {
				if (knownIds.has(item.id)) return;
				knownIds.add(item.id);
				const motion = cardMotion(item.id);
				if (entered?.id === item.id && !reduce.current) {
					const width = deckEl?.offsetWidth ?? 300;
					const sign = entered.direction === 'right' ? 1 : -1;
					void motion.x.set(sign * width * OFFSCREEN, { instant: true });
					void motion.opacity.set(0, { duration: 0 });
					if (depth === 0) lean = 1;
					motion.x.target = 0;
					void motion.opacity.set(1, { duration: EXIT_MS, easing: easeOut });
					restoring = null;
				} else if (!firstPaint) {
					void motion.opacity.set(0, { duration: 0 });
					void motion.opacity.set(1, { duration: 200, easing: easeOut });
					if (entered?.id === item.id) restoring = null;
				}
			});
		});
	});

	// The top card owns the lean, the tilt and the shear: they follow its x as
	// it is dragged, springs home, or flies back in on an undo.
	const lastXById = new Map<string, { x: number; t: number }>();
	$effect(() => {
		const currentTop = topItem;
		if (!currentTop) return;
		const motion = cardMotion(currentTop.id);
		const xValue = motion.x.current;
		const grab = grabFor(currentTop.id);
		untrack(() => {
			if (reduce.current) {
				lean = Math.min(1, Math.abs(xValue) / threshold);
				motion.rotate.target = 0;
				motion.skewX.target = 0;
				return;
			}
			lean = Math.min(1, Math.abs(xValue) / threshold);
			motion.rotate.target = clamp(xValue * ROTATE_PER_PX * grab, -MAX_ROTATE, MAX_ROTATE);
			const now = performance.now();
			const previous = lastXById.get(currentTop.id);
			let velocity = 0;
			if (previous && now > previous.t) velocity = (xValue - previous.x) / ((now - previous.t) / 1000);
			lastXById.set(currentTop.id, { x: xValue, t: now });
			const pull = clamp(velocity / SHEAR_SPEED, -1, 1);
			motion.skewX.target = -pull * MAX_SHEAR * grab;
		});
	});

	type DragRecord = {
		id: string;
		pointerId: number;
		startClientX: number;
		startClientY: number;
		startPosX: number;
		startPosY: number;
		samples: { x: number; y: number; t: number }[];
	};
	let dragRecord: DragRecord | null = null;

	function dragVelocity(record: DragRecord, axis: 'x' | 'y'): number {
		const now = record.samples[record.samples.length - 1];
		if (!now) return 0;
		const start = record.samples.find((sample) => now.t - sample.t <= 100) ?? record.samples[0];
		const dt = (now.t - start.t) / 1000;
		if (!start || dt <= 0) return 0;
		return (now[axis] - start[axis]) / dt;
	}

	function onCardPointerDown(
		item: T,
		event: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (topItem?.id !== item.id) return;
		const rect = event.currentTarget.getBoundingClientRect();
		// +1 when grabbed on the top half, -1 on the bottom, so the card swings
		// around the pointer like a held card instead of always the same way.
		grabs.set(item.id, event.clientY < rect.top + rect.height / 2 ? 1 : -1);
		const motion = cardMotion(item.id);
		void motion.x.set(motion.x.current, { instant: true });
		void motion.y.set(motion.y.current, { instant: true });
		void motion.opacity.set(motion.opacity.current, { duration: 0 });
		dragRecord = {
			id: item.id,
			pointerId: event.pointerId,
			startClientX: event.clientX,
			startClientY: event.clientY,
			startPosX: motion.x.current,
			startPosY: motion.y.current,
			samples: [{ x: event.clientX, y: event.clientY, t: performance.now() }]
		};
		capturePointer(event.currentTarget, event.pointerId);
	}

	function onCardPointerMove(
		item: T,
		event: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (!dragRecord || dragRecord.id !== item.id || event.pointerId !== dragRecord.pointerId) return;
		const now = performance.now();
		dragRecord.samples.push({ x: event.clientX, y: event.clientY, t: now });
		dragRecord.samples = dragRecord.samples.filter((sample) => now - sample.t <= 150);
		const motion = cardMotion(item.id);
		// The drag writes the raw pointer offset; the drawn y is rubber-banded.
		void motion.x.set(dragRecord.startPosX + (event.clientX - dragRecord.startClientX), {
			instant: true
		});
		void motion.y.set(dragRecord.startPosY + (event.clientY - dragRecord.startClientY), {
			instant: true
		});
	}

	function onCardPointerEnd(
		item: T,
		cancelled: boolean,
		event: PointerEvent & { currentTarget: HTMLElement }
	) {
		if (!dragRecord || dragRecord.id !== item.id || event.pointerId !== dragRecord.pointerId) return;
		releasePointer(event.currentTarget, event.pointerId);
		const record = dragRecord;
		dragRecord = null;
		const motion = cardMotion(item.id);
		if (cancelled) {
			if (reduce.current) {
				void motion.x.set(0, { instant: true });
				void motion.y.set(0, { instant: true });
			} else {
				motion.x.target = 0;
				motion.y.target = 0;
			}
			return;
		}
		record.samples.push({ x: event.clientX, y: event.clientY, t: performance.now() });
		const vx = dragVelocity(record, 'x');
		const vy = dragVelocity(record, 'y');
		const dx = motion.x.current;
		const direction: SwipeDirection | null =
			dx > threshold || (vx > FLICK_VELOCITY && dx > FLICK_DISTANCE)
				? 'right'
				: dx < -threshold || (vx < -FLICK_VELOCITY && dx < -FLICK_DISTANCE)
					? 'left'
					: null;
		if (direction) {
			swipe(direction, { x: vx, y: vy });
			return;
		}
		if (reduce.current) {
			void motion.x.set(0, { instant: true });
			void motion.y.set(0, { instant: true });
			return;
		}
		motion.x.target = 0;
		motion.y.target = 0;
	}

	const deckPadBottom = $derived(poseY(Math.max(1, visible) - 1));
</script>

{#snippet passIcon()}
	{#if leftIcon}
		{@render leftIcon()}
	{:else}
		<X class="size-5" />
	{/if}
{/snippet}

{#snippet likeIcon()}
	{#if rightIcon}
		{@render rightIcon()}
	{:else}
		<Heart class="size-5" />
	{/if}
{/snippet}

{#snippet undoIcon()}
	<RotateCcw class="size-4" />
{/snippet}

{#snippet deckButton(
	buttonId: string,
	buttonLabel: string,
	buttonDisabled: boolean,
	buttonClass: string,
	onPress: () => void,
	icon: Snippet
)}
	{#snippet tipText()}
		{buttonLabel}
	{/snippet}
	<Tooltip content={tipText} side="bottom">
		<button
			type="button"
			aria-label={buttonLabel}
			disabled={buttonDisabled}
			onclick={onPress}
			onpointerdown={() => {
				if (!reduce.current && !buttonDisabled) pressSpring(buttonId).target = 0.92;
			}}
			onpointerup={() => (pressSpring(buttonId).target = 1)}
			onpointerleave={() => (pressSpring(buttonId).target = 1)}
			onpointercancel={() => (pressSpring(buttonId).target = 1)}
			style="transform: scale({pressSpring(buttonId).current});"
			class={cn(
				'grid place-items-center rounded-full border border-border bg-background text-muted-foreground outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40',
				buttonClass
			)}
		>
			{@render icon()}
		</button>
	</Tooltip>
{/snippet}

{#snippet deckCard(item: T, depth: number, isLeaving: boolean)}
	{@const motion = cardMotion(item.id)}
	{@const isTop = !isLeaving && depth === 0}
	{@const effective = isLeaving
		? 0
		: Math.max(0, depth - lean - catchUp.current)}
	{@const liftY = reduce.current ? motion.y.current : rubberBand(motion.y.current)}
	{@const rightStamp = clamp(
		(motion.x.current - threshold * 0.25) / (threshold * 0.75 || 1),
		0,
		1
	)}
	{@const leftStamp = clamp(
		(-motion.x.current - threshold * 0.25) / (threshold * 0.75 || 1),
		0,
		1
	)}
	<div
		aria-hidden={isTop ? undefined : true}
		inert={!isTop}
		class="absolute inset-0 origin-bottom"
		style="z-index: {isLeaving ? shown.length + 1 : shown.length - depth}; transform: translateY({poseY(
			effective
		)}px) scale({poseScale(effective)});"
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			role="group"
			aria-label={isTop
				? t('card', { index: position, count: items.length })
				: undefined}
			onpointerdown={isTop ? (event) => onCardPointerDown(item, event) : undefined}
			onpointermove={isTop ? (event) => onCardPointerMove(item, event) : undefined}
			onpointerup={isTop ? (event) => onCardPointerEnd(item, false, event) : undefined}
			onpointercancel={isTop ? (event) => onCardPointerEnd(item, true, event) : undefined}
			style="opacity: {motion.opacity.current}; transform: translate({motion.x.current}px, {liftY}px) rotate({motion.rotate.current}deg) skewX({motion.skewX.current}deg);"
			class={cn(
				'relative size-full overflow-hidden rounded-2xl border border-border bg-card',
				isTop && cn('cursor-grab touch-none active:cursor-grabbing', TOUCH_GESTURE_CLASS),
				cardClassName
			)}
		>
			{@render renderCard(item)}
			<span
				aria-hidden="true"
				style="opacity: {rightStamp};"
				class="pointer-events-none absolute top-4 left-4 -rotate-12 rounded-full border-2 border-success bg-background/90 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-success uppercase"
			>
				{t('right')}
			</span>
			<span
				aria-hidden="true"
				style="opacity: {leftStamp};"
				class="pointer-events-none absolute top-4 right-4 rotate-12 rounded-full border-2 border-destructive bg-background/90 px-2.5 py-0.5 text-xs font-semibold text-destructive uppercase tracking-wide"
			>
				{t('left')}
			</span>
		</div>
	</div>
{/snippet}

<section aria-label={ariaLabel ?? t('label')} class={cn('w-full max-w-60', className)}>
	<div style="padding-bottom: {deckPadBottom}px;">
		<div bind:this={deckEl} class="relative isolate aspect-[3/4] w-full">
			<div
				class="absolute inset-0 grid place-items-center rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground"
			>
				{#if empty}
					{@render empty()}
				{:else}
					{t('empty')}
				{/if}
			</div>
			{#each leaving as entry (entry.item.id)}
				{@render deckCard(entry.item, 0, true)}
			{/each}
			{#each shown as item, depth (item.id)}
				{@render deckCard(item, depth, false)}
			{/each}
		</div>
	</div>

	{#if controls}
		<div class="mt-5 flex items-center justify-center gap-3">
			{@render deckButton(
				'pass',
				t('left'),
				!topItem,
				'size-12 hover:text-destructive',
				() => swipe('left'),
				passIcon
			)}
			{@render deckButton(
				'undo',
				t('undo'),
				!lastDecision,
				'size-9 hover:text-foreground',
				undo,
				undoIcon
			)}
			{@render deckButton(
				'like',
				t('right'),
				!topItem,
				'size-12 hover:text-success',
				() => swipe('right'),
				likeIcon
			)}
		</div>
	{/if}

	<div aria-live="polite" class="sr-only">
		{announcement}
	</div>
</section>
