<script lang="ts" module>
	import type { Tween as TweenValue } from 'svelte/motion';
	import type { BookshelfBook } from '../bookshelf.svelte';

	export interface BookshelfBookViewProps {
		/** The book data: id, title, author, colors, cover image and thickness. */
		book: BookshelfBook;
		/** Accessible name for the book's hit button. */
		name: string;
		/** Slot position along the shelf, in px. */
		x: number;
		/** Lag in ms before this book slides, shared with the open book's neighbours. */
		slideDelay?: number;
		/** Shared shelf pan, in px. */
		pan: TweenValue<number>;
		/** Whether this book is the open one. */
		open: boolean;
		/** Whether this book just closed and is still travelling back onto the shelf. */
		closing: boolean;
		/** Whether the pointer hovers this book. */
		hovered: boolean;
		/** Whether the open cover may tilt toward the mouse. */
		tilt: boolean;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Book height in px. */
		height: number;
		/** Open cover width in px. */
		cover: number;
		/** Registers the flat hit button element with the shelf. */
		buttonRef: (el: HTMLButtonElement | null) => void;
		/** Toggles this book open or closed. */
		onToggle: () => void;
		/** Reports pointer entry and exit over this book. */
		onHover: (over: boolean) => void;
		/** Called when the pull-back animation settles onto the shelf. */
		onSettled: () => void;
	}

	const DEFAULT_THICKNESS = 40;
	// How far the open book comes toward the viewer, past the spines.
	const PULL_DEPTH = 40;
	// Hover: a finger hooks the top of the spine, lifts it and tips it out a little.
	const HOVER_LIFT = 8;
	const HOVER_DEPTH = 10;
	const HOVER_TIP = 5;
	// Largest cursor tilt of the open cover, in degrees.
	const MAX_TILT = 6;
	// Shade at the far end of a turn: a face turned side-on to the viewer.
	const SIDE_SHADE = 0.5;
	// A book turning in 3D gets a little more time than a UI transition.
	const PULL_MS = 420;
	const TURN_MS = 500;
	const LAG_MS = 80;
	const FADE_MS = 200;

	// The focus outline is drawn on the book's faces, so it follows the 3D book
	// rather than the flat hit button that holds focus.
	const FOCUS_RING =
		'group-has-[button:focus-visible]:outline-2 group-has-[button:focus-visible]:outline-offset-2 group-has-[button:focus-visible]:outline-ring';

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}

	function readableText(color: string) {
		const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
		if (!hex) return '#ffffff';
		const full =
			hex.length === 3
				? hex
						.split('')
						.map((c) => c + c)
						.join('')
				: hex;
		const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16) / 255);
		const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
		return luminance > 0.55 ? '#1c1917' : '#fafaf9';
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_MOUSE } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';

	let {
		book,
		name,
		x,
		slideDelay = 0,
		pan,
		open,
		closing,
		hovered,
		tilt,
		reduce,
		height,
		cover,
		buttonRef,
		onToggle,
		onHover,
		onSettled
	}: BookshelfBookViewProps = $props();

	const thickness = $derived(book.thickness ?? DEFAULT_THICKNESS);
	const text = $derived(book.textColor ?? readableText(book.color));
	const turned = $derived(open && !reduce);
	const lifted = $derived(hovered && !open && !reduce);
	// Offset that keeps the turned book's cover inside its slot and level with
	// the spines: the box turns around its middle, then shifts by this much.
	const turnOffset = $derived((cover - thickness) / 2);

	const initialTurned = untrack(() => open && !reduce);
	const initialTurn = untrack(() => (cover - (book.thickness ?? DEFAULT_THICKNESS)) / 2);

	const slideTween = new Tween(untrack(() => x), { duration: TURN_MS, easing: easeOut });
	const turnAngleTween = new Tween(initialTurned ? -90 : 0, { duration: TURN_MS, easing: easeOut });
	const turnXTween = new Tween(initialTurned ? initialTurn : 0, {
		duration: TURN_MS,
		easing: easeOut
	});
	const turnZTween = new Tween(initialTurned ? initialTurn : 0, {
		duration: TURN_MS,
		easing: easeOut
	});
	const pullYTween = new Tween(0, { duration: PULL_MS, easing: easeOut });
	const pullZTween = new Tween(initialTurned ? PULL_DEPTH : 0, {
		duration: PULL_MS,
		easing: easeOut
	});
	const pullRotateTween = new Tween(0, { duration: PULL_MS, easing: easeOut });

	const tiltOpts = {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	};
	const tiltXSpring = new Spring(0, tiltOpts);
	const tiltYSpring = new Spring(0, tiltOpts);

	const shadowOpacityTween = new Tween(untrack(() => (open ? 1 : 0)), {
		duration: PULL_MS,
		easing: easeOut
	});
	const shadowScaleTween = new Tween(untrack(() => (open || reduce ? 1 : 0.6)), {
		duration: PULL_MS,
		easing: easeOut
	});
	const spineOpacityTween = new Tween(untrack(() => (open && reduce ? 0 : 1)), {
		duration: FADE_MS,
		easing: easeOut
	});
	const coverOpacityTween = new Tween(untrack(() => (reduce && !open ? 0 : 1)), {
		duration: FADE_MS,
		easing: easeOut
	});

	$effect(() => {
		void slideTween.set(x, {
			duration: reduce ? 0 : TURN_MS,
			easing: easeOut,
			delay: reduce ? 0 : slideDelay
		});
	});

	$effect(() => {
		const opts = {
			duration: reduce ? 0 : TURN_MS,
			easing: easeOut,
			delay: reduce ? 0 : open ? LAG_MS : 0
		};
		void turnAngleTween.set(turned ? -90 : 0, opts);
		void turnXTween.set(turned ? turnOffset : 0, opts);
		void turnZTween.set(turned ? turnOffset : 0, opts);
	});

	$effect(() => {
		const opts = {
			duration: reduce ? 0 : PULL_MS,
			easing: easeOut,
			delay: reduce ? 0 : closing && !open ? LAG_MS : 0
		};
		void pullYTween.set(lifted ? -HOVER_LIFT : 0, opts);
		void pullRotateTween.set(lifted ? -HOVER_TIP : 0, opts);
		const settled = pullZTween.set(turned ? PULL_DEPTH : lifted ? HOVER_DEPTH : 0, opts);
		if (closing && !open) {
			void settled.then(() => {
				if (untrack(() => closing && !open)) onSettled();
			});
		}
	});

	$effect(() => {
		const opts = {
			duration: reduce ? FADE_MS : PULL_MS,
			easing: easeOut
		};
		void shadowOpacityTween.set(open ? 1 : 0, opts);
		void shadowScaleTween.set(open || reduce ? 1 : 0.6, opts);
	});

	$effect(() => {
		void spineOpacityTween.set(open && reduce ? 0 : 1, { duration: FADE_MS, easing: easeOut });
		void coverOpacityTween.set(reduce && !open ? 0 : 1, { duration: FADE_MS, easing: easeOut });
	});

	// Each face darkens as it turns side-on to the viewer and lights up as it
	// comes round to face them, tied to the angle so it stays in step when a
	// turn is interrupted.
	const angle = $derived(turnAngleTween.current);
	const coverShade = $derived(((angle + 90) / 90) * SIDE_SHADE);
	const spineShade = $derived(SIDE_SHADE - ((angle + 90) / 90) * SIDE_SHADE);
	// Paint order follows the turn: while the cover is more than half turned
	// toward the viewer the book is in front of its neighbours.
	const frontZ = $derived(angle < -45 ? 3 : 1);
	const backZ = $derived(angle < -45 ? 2 : 1);
	// Reduced motion never turns: the flat open cover simply sits on top.
	const zIndex = $derived(reduce ? (open ? 3 : 1) : open ? frontZ : closing ? backZ : 1);

	const canTilt = $derived(tilt && turned);
	$effect(() => {
		if (!canTilt) {
			tiltXSpring.target = 0;
			tiltYSpring.target = 0;
		}
	});

	let buttonEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		buttonRef(buttonEl);
		return () => buttonRef(null);
	});

	function onButtonPointerMove(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		if (!canTilt || event.pointerType !== 'mouse') return;
		// The hit button lies flat over the open cover, so its box is the cover's.
		const rect = event.currentTarget.getBoundingClientRect();
		if (!rect.width) return;
		const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
		const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
		tiltYSpring.target = (px - 0.5) * 2 * MAX_TILT;
		tiltXSpring.target = (0.5 - py) * 2 * MAX_TILT;
	}
</script>

<li
	class="group absolute top-0 left-0 [transform-style:preserve-3d]"
	style="width: {thickness}px; height: {height}px; z-index: {zIndex}; transform: translateX({slideTween.current}px);"
>
	<span
		class="absolute inset-0 block [transform-style:preserve-3d]"
		style="transform: translateX({pan.current}px);"
	>
		<!-- The book is picture only. A browser hit-tests a 3D-turned cover
			only inside its parent's box, which is the spine's, so the open
			cover would ignore most clicks. A flat button over the book's
			footprint (spine closed, cover open) takes the input instead. -->
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 block [transform-style:preserve-3d]"
		>
			<!-- Pull: off the shelf toward the viewer, or a lift and tip on hover. -->
			<span
				class="absolute top-0 left-0 block [transform-style:preserve-3d]"
				style="width: {thickness}px; height: {height}px; transform-origin: 50% 100% 0; transform: translate3d(0px, {pullYTween.current}px, {pullZTween.current}px) rotateX({pullRotateTween.current}deg);"
			>
				<!-- A soft pool under the open book that spreads as it comes off the shelf. -->
				<span
					class="pointer-events-none absolute left-0 block bg-[radial-gradient(closest-side,rgba(0,0,0,0.42),rgba(0,0,0,0))]"
					style="top: {height - 12}px; width: {cover}px; height: 28px; opacity: {shadowOpacityTween.current}; transform: translateZ(-2px) scaleX({shadowScaleTween.current}); transform-origin: center;"
				></span>
				<!-- Tilt: the open cover leans toward the mouse. -->
				<span
					class="absolute top-0 left-0 block [transform-style:preserve-3d]"
					style="width: {thickness}px; height: {height}px; transform: rotateX({tiltXSpring.current}deg) rotateY({tiltYSpring.current}deg); transform-origin: {cover / 2}px 50% 0;"
				>
					<!-- Turn: spine to cover, around the middle of the book. -->
					<span
						class="absolute top-0 left-0 block [transform-style:preserve-3d]"
						style="width: {thickness}px; height: {height}px; transform-origin: {thickness / 2}px 50% {-cover / 2}px; transform: translate3d({turnXTween.current}px, 0px, {turnZTween.current}px) rotateY({turnAngleTween.current}deg);"
					>
						<span
							class={cn(
								'absolute top-0 left-0 flex flex-col items-center overflow-hidden rounded-[2px] py-3 [backface-visibility:hidden]',
								FOCUS_RING
							)}
							style="width: {thickness}px; height: {height}px; background-color: {book.color}; color: {text}; opacity: {spineOpacityTween.current};"
						>
							<!-- Rounded cloth: a dark rim on each edge and a soft highlight. -->
							<span
								class="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.28),rgba(255,255,255,0.14)_28%,rgba(255,255,255,0)_55%,rgba(0,0,0,0.22))]"
							></span>
							<span class="pointer-events-none absolute inset-x-0 top-2 h-px bg-current opacity-30"></span>
							<span class="pointer-events-none absolute inset-x-0 bottom-2 h-px bg-current opacity-30"></span>
							{#if book.author}
								<span
									class="relative max-h-[30%] min-h-0 overflow-hidden text-ellipsis whitespace-nowrap font-sans text-[11px] uppercase tracking-[0.14em] opacity-75 [writing-mode:vertical-rl]"
								>
									{book.author}
								</span>
							{/if}
							<span
								class="relative mt-3 min-h-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-serif text-sm leading-none [writing-mode:vertical-rl]"
							>
								{book.title}
							</span>
							{#if !reduce}
								<span
									class="pointer-events-none absolute inset-0 bg-black"
									style="opacity: {spineShade};"
								></span>
							{/if}
						</span>
						<span
							class={cn(
								'absolute top-0 left-0 flex flex-col justify-between overflow-hidden rounded-r-[3px] rounded-l-[2px] p-5 text-left [backface-visibility:hidden]',
								FOCUS_RING
							)}
							style="width: {cover}px; height: {height}px; background-color: {book.color}; color: {text}; transform-origin: 0 50%; transform: {reduce
								? 'none'
								: `translateX(${thickness}px) rotateY(90deg)`}; opacity: {coverOpacityTween.current};"
						>
							{#if book.coverImage}
								<img
									src={book.coverImage}
									alt=""
									draggable={false}
									class="absolute inset-0 h-full w-full object-cover"
								/>
							{:else}
								<span class="relative line-clamp-4 font-serif text-xl leading-tight">
									{book.title}
								</span>
								{#if book.author}
									<span
										class="relative font-sans text-[11px] uppercase tracking-[0.14em] opacity-75"
									>
										{book.author}
									</span>
								{/if}
							{/if}
							<!-- Hinge: the board folds into the spine a few px in from the edge. -->
							<span
								class="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.35),rgba(255,255,255,0.1)_3%,rgba(0,0,0,0.12)_5%,rgba(0,0,0,0)_9%)]"
							></span>
							{#if !reduce}
								<span
									class="pointer-events-none absolute inset-0 bg-black"
									style="opacity: {coverShade};"
								></span>
							{/if}
						</span>
					</span>
				</span>
			</span>
		</span>
		<button
			bind:this={buttonEl}
			type="button"
			aria-label={name}
			aria-pressed={open}
			onclick={onToggle}
			onpointerenter={(event) => {
				if (event.pointerType === 'mouse') onHover(true);
			}}
			onpointerleave={() => {
				onHover(false);
				tiltXSpring.target = 0;
				tiltYSpring.target = 0;
			}}
			onpointermove={onButtonPointerMove}
			class="absolute top-0 left-0 cursor-pointer border-0 bg-transparent p-0 outline-none"
			style="width: {open ? cover : thickness}px; height: {height}px;"
		></button>
	</span>
</li>
