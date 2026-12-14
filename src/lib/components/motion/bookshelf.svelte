<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const bookshelfMessages = {
		label: 'Bookshelf',
		book: '{title}',
		bookWithAuthor: '{title} by {author}'
	};

	export type BookshelfMessages = typeof bookshelfMessages;

	export type BookshelfBook = {
		/** Unique key for the book, used in `value` and `onValueChange`. */
		id: string;
		/** Title printed on the spine and typeset cover, and the book's accessible name. */
		title: string;
		/** Author printed on the spine and cover and added to the accessible name. */
		author?: string;
		/** Cloth color of the spine and cover. Any CSS color. */
		color: string;
		/** Text color on the spine and cover. Defaults to black or white, picked
		 * from `color` when it is a hex value, else white. */
		textColor?: string;
		/** Front cover image. Without one, the cover is typeset from the title and author. */
		coverImage?: string;
		/** Spine width in px. */
		thickness?: number;
	};

	export interface BookshelfProps {
		/** Books on the shelf, in order. */
		books: BookshelfBook[];
		/** Id of the open book, or null (`bind:value`). */
		value?: string | null;
		/** Id of the book open at first when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the book id, or `null` when it closes, when the open book changes. */
		onValueChange?: (id: string | null) => void;
		/** Book height in px. Default: 300 */
		height?: number;
		/** Cover width as a fraction of the height. Default: 0.68 */
		coverRatio?: number;
		/** Space between closed books in px. Default: 3 */
		gap?: number;
		/** Extra space on each side of the open book in px. Default: 16 */
		openGap?: number;
		/** Tilt the open cover toward the mouse. Mouse only, off with reduced motion. Default: true */
		tilt?: boolean;
		/** Play a slide as a book comes out or goes back, and a soft tap as the
		 * mouse runs along the spines. Default: false */
		sound?: boolean;
		/** Override any built-in string. */
		labels?: Partial<BookshelfMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// A book turning in 3D reads as a physical object, so it gets a little more
	// time than a UI transition. Opening pulls the book forward first and turns
	// it a beat later; closing turns it back first and pushes it in a beat
	// later, so the exit mirrors the entry.
	const TURN_MS = 500;
	const LAG_MS = 80;

	const DEFAULT_THICKNESS = 40;
	const PERSPECTIVE = 1600;
	// A drag starts after this many px sideways, so a tap stays a tap.
	const DRAG_SLOP = 6;
	// How far a released drag keeps gliding: velocity (px/s) times this.
	const FLING = 0.22;
	// Past either end, the row follows the finger at this fraction.
	const RUBBER = 0.3;

	type Layout = { slots: number[]; width: number };

	function layoutShelf(
		books: BookshelfBook[],
		openIndex: number,
		cover: number,
		gap: number,
		openGap: number
	): Layout {
		const slots: number[] = [];
		let x = 0;
		books.forEach((book, i) => {
			const open = i === openIndex;
			if (i > 0) x += open || i - 1 === openIndex ? openGap : gap;
			slots.push(x);
			x += open ? cover : (book.thickness ?? DEFAULT_THICKNESS);
		});
		return { slots, width: x };
	}

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { createBookSounds, type BookSounds } from '../../book-sounds';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';
	import BookView from './bookshelf/book.svelte';

	let {
		books,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		height = 300,
		coverRatio = 0.68,
		gap = 3,
		openGap = 16,
		tilt = true,
		sound = false,
		labels,
		class: className
	}: BookshelfProps = $props();

	const t = useMessages('bookshelf', bookshelfMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const canHoverHook = useHoverCapable();
	const canHover = $derived(canHoverHook.current);

	// Created on first use, so a silent shelf never touches Web Audio.
	let bookSounds: BookSounds | null = null;
	function getSounds(): BookSounds | null {
		if (!sound) return null;
		bookSounds ??= createBookSounds();
		return bookSounds;
	}
	$effect(() => {
		return () => {
		bookSounds?.dispose();
		bookSounds = null;
		};
	});

	let internalValue = $state<string | null>(untrack(() => defaultValue));
	const openId = $derived(valueProp === undefined ? internalValue : valueProp);
	const openIndex = $derived(books.findIndex((b) => b.id === openId));

	// The book that just closed keeps painting above its neighbours until it
	// is back on the shelf, so it never slips under them mid-turn.
	let closingId = $state<string | null>(null);

	function setOpen(id: string | null) {
		if (id === openId) return;
		closingId = openId;
		if (valueProp === undefined) internalValue = id;
		else valueProp = id;
		onValueChange?.(id);
		// A switch plays only the new book's slide; two at once is noise.
		if (id === null) getSounds()?.push();
		else getSounds()?.pull();
	}

	const cover = $derived(Math.round(height * coverRatio));
	const closed = $derived(layoutShelf(books, -1, cover, gap, openGap));
	const shelf = $derived(layoutShelf(books, openIndex, cover, gap, openGap));

	// Fit the closed shelf to the container; an open book that no longer fits
	// pans the row so it stays in view.
	let frameEl = $state<HTMLDivElement | null>(null);
	let frameWidth = $state(0);
	$effect(() => {
		const el = frameEl;
		if (!el) return;
		frameWidth = el.clientWidth;
		const observer = new ResizeObserver(([entry]) => {
			frameWidth = entry.contentRect.width;
		});
		observer.observe(el);
		return () => observer.disconnect();
	});
	const fit = $derived(frameWidth && closed.width ? Math.min(1, frameWidth / closed.width) : 1);
	const visible = $derived(frameWidth ? frameWidth / fit : shelf.width);
	// Static per width, so the fade doesn't pop in and out as books open.
	const canOverflow = $derived(
		frameWidth > 0 && closed.width + cover + 2 * openGap > visible
	);
	const overflowing = $derived(openIndex >= 0 && shelf.width > visible);

	const rowX = $derived.by(() => {
		let x = -shelf.width / 2;
		if (overflowing) {
			const center = shelf.slots[openIndex] + cover / 2;
			x = clamp(-center, visible / 2 - shelf.width, -visible / 2);
		}
		return x;
	});

	// Swipe (or scroll sideways) to see books cut off by the edges. The pan
	// rides on top of the automatic centring and resets when a book opens.
	const panTween = new Tween(0, { duration: TURN_MS, easing: easeOut });
	const panMin = $derived(overflowing ? visible / 2 - shelf.width - rowX : 0);
	const panMax = $derived(overflowing ? -visible / 2 - rowX : 0);

	$effect(() => {
		// Re-centre on every open, close or switch; the row's own move runs on
		// the same timing, so the two read as one.
		void openId;
		if (untrack(() => panTween.current) === 0) return;
		void panTween.set(0, { duration: reduce ? 0 : TURN_MS, easing: easeOut });
	});

	type PanDrag = {
		id: number;
		x: number;
		y: number;
		pan: number;
		dragging: boolean;
		lastX: number;
		lastT: number;
		vx: number;
	};
	let panDrag: PanDrag | null = null;
	let swallowClick = false;

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		swallowClick = false;
		// Browsers only start audio from a gesture; unlock it on the first press.
		getSounds()?.prepare();
		if (!overflowing) return;
		void panTween.set(panTween.current, { duration: 0 });
		panDrag = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			pan: panTween.current,
			dragging: false,
			lastX: event.clientX,
			lastT: performance.now(),
			vx: 0
		};
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const d = panDrag;
		if (!d || d.id !== event.pointerId) return;
		const dx = event.clientX - d.x;
		if (!d.dragging) {
			if (Math.abs(dx) < DRAG_SLOP || Math.abs(dx) < Math.abs(event.clientY - d.y)) {
				return;
			}
			d.dragging = true;
			capturePointer(event.currentTarget, event.pointerId);
		}
		const raw = d.pan + dx / fit;
		const over = raw > panMax ? raw - panMax : raw < panMin ? raw - panMin : 0;
		void panTween.set(raw - over + over * RUBBER, { duration: 0 });
		const now = performance.now();
		const dt = now - d.lastT;
		if (dt > 0) d.vx = ((event.clientX - d.lastX) / dt) * 1000;
		d.lastX = event.clientX;
		d.lastT = now;
	}

	function onPointerUp(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const d = panDrag;
		if (!d || d.id !== event.pointerId) return;
		panDrag = null;
		if (!d.dragging) return;
		releasePointer(event.currentTarget, event.pointerId);
		swallowClick = true;
		const target = clamp(panTween.current + (d.vx * FLING) / fit, panMin, panMax);
		void panTween.set(target, { duration: reduce ? 0 : TURN_MS, easing: easeOut });
	}

	function onWheel(event: WheelEvent) {
		if (!overflowing || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
		void panTween.set(clamp(panTween.current - event.deltaX / fit, panMin, panMax), {
			duration: 0
		});
	}

	let buttonEls: (HTMLButtonElement | null)[] = [];
	function onListKeyDown(event: KeyboardEvent & { currentTarget: HTMLUListElement }) {
		const index = buttonEls.indexOf(event.target as HTMLButtonElement);
		if (index < 0) return;
		let next = index;
		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
		else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = books.length - 1;
		else if (event.key === 'Escape' && openId !== null) {
			event.preventDefault();
			setOpen(null);
			return;
		} else return;
		event.preventDefault();
		next = clamp(next, 0, books.length - 1);
		buttonEls[next]?.focus({ preventScroll: true });
		// Browsing with a book open keeps one open, like pulling the next one out.
		if (openId !== null && books[next]) setOpen(books[next].id);
	}

	let hoverId = $state<string | null>(null);
	// Neighbours make room as the open book turns, so they share its lag.
	const slideDelay = $derived(reduce ? 0 : openIndex >= 0 ? LAG_MS : 0);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={frameEl}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
	onwheel={onWheel}
	class={cn(
		'relative w-full touch-pan-y [clip-path:inset(0)]',
		TOUCH_GESTURE_CLASS,
		// Books cut by the edge fade out, so the row reads as continuing.
		canOverflow &&
			'[mask-image:linear-gradient(90deg,transparent,#000_28px,#000_calc(100%-28px),transparent)]',
		className
	)}
	style="height: {(height + 64) * fit}px;"
>
	<div
		class="absolute top-1/2 left-1/2"
		style="width: 0px; height: {height}px; margin-top: {-height / 2}px; transform: scale({fit});"
	>
		<!-- Flat on purpose: each book is its own 3D scene, painted in z-index
			order, so an open book always sits in front of its neighbours.
			The vanishing point is the centre of the frame. -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<ul
			aria-label={t('label')}
			onkeydown={onListKeyDown}
			onclickcapture={(event) => {
				// A swipe that ends on a book must not open it.
				if (!swallowClick) return;
				swallowClick = false;
				event.preventDefault();
				event.stopPropagation();
			}}
			class="absolute top-0 left-0 m-0 w-0 list-none p-0"
			style="height: {height}px; perspective: {PERSPECTIVE}px; perspective-origin: 0 50%;"
		>
			{#each books as book, i (book.id)}
				{@const bookName = book.author
					? t('bookWithAuthor', { title: book.title, author: book.author })
					: t('book', { title: book.title })}
				<BookView
					{book}
					name={bookName}
					x={rowX + shelf.slots[i]}
					{slideDelay}
					pan={panTween}
					open={i === openIndex}
					closing={book.id === closingId}
					hovered={canHover && hoverId === book.id}
					tilt={tilt && canHover}
					{reduce}
					{height}
					{cover}
					buttonRef={(el) => {
						buttonEls[i] = el;
					}}
					onToggle={() => setOpen(i === openIndex ? null : book.id)}
					onHover={(over) => {
						hoverId = over ? book.id : hoverId === book.id ? null : hoverId;
						if (over && i !== openIndex) getSounds()?.tap();
					}}
					onSettled={() => {
						if (closingId === book.id) closingId = null;
					}}
				/>
			{/each}
		</ul>
	</div>
</div>
