<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface TimelineEvent {
		/** Stable identity, used for `value` and keys. */
		id: string;
		/** ISO date string or Date. Read in UTC. */
		date: string | Date;
		/** Card heading under the date, cut to 1 line. */
		title: string;
		/**
		 * Visual shown inside the card. Keep it non-interactive: the card itself
		 * is the button.
		 */
		media?: Snippet;
		/** Footer line under the media: a stat, a tag, a reaction count. */
		meta?: Snippet;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const timelineMessages = {
		label: 'Timeline',
		hint: 'Use the left and right arrow keys to move between events.'
	};

	export type TimelineMessages = typeof timelineMessages;

	export interface TimelineProps {
		/** The events, each shown as a card along the timeline. */
		events: TimelineEvent[];
		/** Focused event id (`bind:value`). */
		value?: string;
		/** Initially focused event id (uncontrolled). Defaults to the first event. */
		defaultValue?: string;
		/** Called with the event id when a different event comes into focus. */
		onValueChange?: (id: string) => void;
		/** Card width in px at full size. Shrinks to fit narrow containers. Default: 340 */
		itemWidth?: number;
		/** Stage height in px. Default: 600 */
		height?: number;
		/** Large year numerals drifting behind the cards. Default: true */
		years?: boolean;
		/** A group of ticks in each gap between cards. Default: true */
		ruler?: boolean;
		/** Lines fanning from the top and bottom center to the cards near the center. Default: true */
		cables?: boolean;
		/** Formats the date on each card. Defaults to a short date like "Mar 4 ’24". */
		formatDate?: (date: Date) => string;
		/** Formats the large year numerals. Defaults to a 2-digit year like "’24". */
		formatYear?: (date: Date) => string;
		/** Accessible name for the timeline. Default: "Timeline" */
		'aria-label'?: string;
		/** Override any built-in string. */
		labels?: Partial<TimelineMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	// Timeline-specific: a release spring that takes the flick velocity, so the
	// track coasts on past the finger and settles onto an event without a step.
	// Svelte's Spring integrates per frame (dt ≈ 1 at 60fps) and clamps its
	// stiffness/damping to 0..1, so the continuous spring is mass-folded first
	// (k/m, c/m) and then converted per frame: ÷fps² for stiffness, ÷fps for
	// damping. Raw motion-scale values would clamp to a one-frame snap.
	const GLIDE_SPRING = { stiffness: 120, damping: 24, mass: 1 };
	const GLIDE_OPTS = {
		stiffness: GLIDE_SPRING.stiffness / GLIDE_SPRING.mass / 3600,
		damping: GLIDE_SPRING.damping / GLIDE_SPRING.mass / 60,
		precision: 0.001
	};

	// Projected events per unit of release velocity (events/s), capped.
	const FLICK_MOMENTUM = 0.3;
	const MAX_FLICK_EVENTS = 4;

	// Pointer travel before a press becomes a drag. Below it the press is a click.
	const DRAG_THRESHOLD = 4;

	// Past either end the track follows the pointer at this fraction.
	const RUBBER_BAND = 0.3;

	// Neighbours rest at this scale, veiled by SIDE_DIM; the focused event sits
	// at full strength. The card is dimmed by a veil in the stage colour rather
	// than by opacity, so it stays solid and nothing behind shows through it.
	const SIDE_SCALE = 0.72;
	const SIDE_DIM = 0.45;

	// Year numerals drift at this fraction of the track speed, so they read as a
	// far layer behind the cards.
	const YEAR_PARALLAX = 0.5;

	// Gap above the year numerals, as a fraction of their font size.
	const YEAR_INSET = 0.33;

	// Cards sit on the stage middle, between two equal bands: the top one holds
	// the year numerals, and each holds the apex one fan of cables leaves from.
	const CARD_CENTER = 0.5;

	// Each gap between cards holds a group of ticks: GAP_TICKS lines spread over
	// GAP_TICK_SPAN of the gap, the middle one taller and brighter. Heights are
	// fractions of the card width so the group scales with the cards.
	const GAP_TICKS = 5;
	const GAP_TICK_SPAN = 0.7;
	const TICK_SHORT = 0.13;
	const TICK_TALL = 0.2;

	// Cables reach this far across a card's half-width, so they meet its top edge
	// just inside the corners.
	const CABLE_REACH = 0.8;
	// Only the centered card and its two neighbours carry cables: full strength
	// out to CABLE_HOLD events from the center, gone by CABLE_FADE, so the fan
	// stays at six lines however many events there are.
	const CABLE_HOLD = 1;
	const CABLE_FADE = 1.6;

	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, value));

	type Geometry = {
		/** Track px per event. */
		step: number;
		/** Card width at full size. */
		cardWidth: number;
		/** Distance from the focused card's center to a neighbour's. */
		near: number;
		halfWidth: number;
	};

	/** Card center relative to the stage center. Over the first step a card
	 * travels `near`, which leaves the same gap beside the bigger focused card
	 * as between the smaller cards further out, one `step` apart. */
	function cardX(o: number, { step, near }: Geometry) {
		const a = Math.abs(o);
		return Math.sign(o) * (a <= 1 ? a * near : near + (a - 1) * step);
	}

	function cardScale(o: number) {
		return 1 - (1 - SIDE_SCALE) * Math.min(Math.abs(o), 1);
	}

	const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

	function toDate(date: string | Date) {
		return typeof date === 'string' ? new Date(date) : date;
	}

	function defaultFormatYear(date: Date) {
		return `’${String(date.getUTCFullYear()).slice(-2)}`;
	}

	function defaultFormatDate(date: Date) {
		return `${MONTH.format(date)} ${date.getUTCDate()} ${defaultFormatYear(date)}`;
	}

	let {
		events,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		itemWidth = 340,
		height = 600,
		years = true,
		ruler = true,
		cables = true,
		formatDate,
		formatYear = defaultFormatYear,
		'aria-label': ariaLabel,
		labels,
		class: className
	}: TimelineProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('timeline', timelineMessages, () => labels);
	const loc = useLocale();

	const baseId = untrack(() => `beui-timeline-${Math.random().toString(36).slice(2, 10)}`);
	const hintId = `${baseId}-hint`;

	let internal = $state<string | undefined>(untrack(() => defaultValue ?? events[0]?.id));
	const activeId = $derived(valueProp ?? internal);
	// Resolved during render: an unknown or removed id falls back to the first
	// event, so there is always exactly one tab stop.
	const activeIndex = $derived.by(() => {
		const found = events.findIndex((e) => e.id === activeId);
		return found === -1 ? 0 : found;
	});
	const last = $derived(Math.max(0, events.length - 1));

	// Without a locale keep the English "Mar 4 ’24" so server and client match.
	const formatDateLabel = $derived.by(() => {
		if (formatDate) return formatDate;
		const locale = loc.locale;
		if (!locale) return defaultFormatDate;
		const format = new Intl.DateTimeFormat(locale, {
			day: 'numeric',
			month: 'short',
			year: '2-digit',
			timeZone: 'UTC'
		});
		return (date: Date) => format.format(date);
	});

	let stageEl = $state<HTMLElement | null>(null);
	let width = $state(0);

	$effect(() => {
		const el = stageEl;
		if (!el) return;
		width = el.clientWidth;
		const observer = new ResizeObserver(([entry]) => {
			width = entry.contentRect.width;
		});
		observer.observe(el);
		return () => observer.disconnect();
	});

	const stageWidth = $derived(width || 800);
	// About a third of the stage at most, so each neighbour shows in full or
	// nearly beside the focused card; phones give the card more of the width
	// and keep a sliver of each neighbour.
	const cardWidth = $derived(
		Math.min(itemWidth, stageWidth * (stageWidth < 640 ? 0.58 : 0.36))
	);
	// One gap everywhere: between the focused card and its neighbours, and
	// between every pair of smaller cards further out.
	// Wide enough to hold the tick group between cards.
	const gap = $derived(clamp(cardWidth * 0.22, 40, 72));
	const geometry = $derived<Geometry>({
		step: cardWidth * SIDE_SCALE + gap,
		cardWidth,
		near: (cardWidth * (1 + SIDE_SCALE)) / 2 + gap,
		halfWidth: stageWidth / 2
	});
	const step = $derived(geometry.step);

	const dates = $derived(events.map((e) => toDate(e.date)));
	const gapEvents = $derived(events.slice(0, -1));

	// One numeral per year, centered on the boundary where that year begins.
	const yearMarks = $derived.by(() => {
		const marks: { key: string; label: string; position: number }[] = [];
		let previous: number | null = null;
		dates.forEach((date, i) => {
			const year = date.getUTCFullYear();
			if (year === previous) return;
			previous = year;
			marks.push({
				key: String(year),
				label: formatYear(date),
				position: i === 0 ? 0 : i - 0.5
			});
		});
		return marks;
	});

	// Track position in events (continuous); event i is centered at scroll = i.
	// Svelte's Spring has no initial-velocity option, so a flick's velocity goes
	// into the projected target (see `settle`) and the spring starts from rest.
	const scroll = new Spring(untrack(() => activeIndex), GLIDE_OPTS);

	// While a glide runs the target is already committed, so the track passing
	// over the events in between must not hand focus back to them.
	let gliding = false;
	let glideGen = 0;

	let dragging = false;
	let dragId = -1;
	let dragStartX = 0;
	let dragStartScroll = 0;
	let dragMoved = false;
	let dragLastX = 0;
	let dragLastT = 0;
	let dragPrevX = 0;
	let dragPrevT = 0;

	function commit(index: number) {
		const target = clamp(index, 0, last);
		const event = events[target];
		if (!event || target === activeIndex) return;
		if (valueProp === undefined) internal = event.id;
		else valueProp = event.id;
		onValueChange?.(event.id);
	}

	function stopGlide() {
		gliding = false;
		glideGen++;
		void scroll.set(scroll.current, { instant: true });
	}

	function glideTo(to: number) {
		const target = clamp(to, 0, last);
		stopGlide();
		commit(target);
		if (reduce.current) {
			void scroll.set(target, { instant: true });
			return;
		}
		gliding = true;
		const gen = ++glideGen;
		void scroll.set(target).then(
			() => {
				if (gen === glideGen) gliding = false;
			},
			() => {
				if (gen === glideGen) gliding = false;
			}
		);
	}

	function settle(velocity: number) {
		const projected =
			scroll.current + clamp(velocity * FLICK_MOMENTUM, -MAX_FLICK_EVENTS, MAX_FLICK_EVENTS);
		glideTo(clamp(Math.round(projected), 0, last));
	}

	function select(index: number, focus = false) {
		const target = clamp(index, 0, last);
		glideTo(target);
		if (focus) {
			stageEl
				?.querySelectorAll<HTMLButtonElement>('[data-slot="timeline-event"] button')
				[target]?.focus({ preventScroll: true });
		}
	}

	function onCardKeyDown(event: KeyboardEvent, index: number) {
		const next =
			event.key === 'ArrowRight'
				? index + 1
				: event.key === 'ArrowLeft'
					? index - 1
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? last
							: null;
		if (next === null) return;
		event.preventDefault();
		select(next, true);
	}

	function onPointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		stopGlide();
		const now = performance.now();
		dragId = event.pointerId;
		dragStartX = event.clientX;
		dragStartScroll = scroll.current;
		dragMoved = false;
		dragLastX = event.clientX;
		dragLastT = now;
		dragPrevX = event.clientX;
		dragPrevT = now;
		dragging = true;
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!dragging || event.pointerId !== dragId) return;
		const dx = event.clientX - dragStartX;
		if (!dragMoved) {
			if (Math.abs(dx) < DRAG_THRESHOLD) return;
			// Capture only once it is a drag, so a plain press still clicks the
			// card under it; after a drag the click lands on the stage instead.
			dragMoved = true;
			capturePointer(event.currentTarget, event.pointerId);
		}
		const raw = dragStartScroll - dx / step;
		const next = raw < 0 ? raw * RUBBER_BAND : raw > last ? last + (raw - last) * RUBBER_BAND : raw;
		void scroll.set(next, { instant: true });
		// Under a drag, focus follows the event nearest the center.
		commit(clamp(Math.round(next), 0, last));
		dragPrevX = dragLastX;
		dragPrevT = dragLastT;
		dragLastX = event.clientX;
		dragLastT = performance.now();
	}

	function onPointerUp(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!dragging || event.pointerId !== dragId) return;
		dragging = false;
		if (!dragMoved) return;
		releasePointer(event.currentTarget, event.pointerId);
		const dt = dragLastT - dragPrevT;
		const vpx = dt > 0 ? (dragLastX - dragPrevX) / dt : 0; // px per ms
		settle((-vpx * 1000) / step); // events per second
	}

	// Horizontal wheel and trackpad swipes move the track; vertical wheel is
	// left to the page. Native listener: it must be non-passive to stop the
	// browser's back-swipe.
	$effect(() => {
		const el = stageEl;
		if (!el) return;
		let settleTimer: ReturnType<typeof setTimeout> | undefined;
		const onWheel = (e: WheelEvent) => {
			if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
			e.preventDefault();
			stopGlide();
			const next = clamp(scroll.current + e.deltaX / step, -0.3, last + 0.3);
			void scroll.set(next, { instant: true });
			commit(clamp(Math.round(next), 0, last));
			clearTimeout(settleTimer);
			settleTimer = setTimeout(() => {
				glideTo(clamp(Math.round(scroll.current), 0, last));
			}, 140);
		};
		el.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			el.removeEventListener('wheel', onWheel);
			clearTimeout(settleTimer);
		};
	});

	// Follow a value changed from outside (controlled), or a list that shrank.
	$effect(() => {
		const idx = activeIndex;
		if (dragging || gliding) return;
		if (clamp(Math.round(untrack(() => scroll.current)), 0, last) === idx) return;
		glideTo(idx);
	});

	$effect(() => () => stopGlide());
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<section
	bind:this={stageEl}
	aria-label={ariaLabel ?? t('label')}
	aria-describedby={hintId}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
	class={cn(
		// clip-path rather than overflow: it also clips composited layers.
		// The whole stage fades at its edges together, so a card never turns
		// see-through over the cables behind it.
		'[mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]',
		'relative w-full cursor-grab touch-pan-y overscroll-x-contain [clip-path:inset(0)] active:cursor-grabbing',
		TOUCH_GESTURE_CLASS,
		className
	)}
	style="height: {height}px;"
>
	<p id={hintId} class="sr-only">{t('hint')}</p>

	{#if years}
		{#each yearMarks as mark (mark.key)}
			{@const markX = (mark.position - scroll.current) * step * YEAR_PARALLAX}
			<div
				aria-hidden="true"
				class="absolute left-1/2"
				style="top: {height * 0.2 * YEAR_INSET}px; transform: translateX({markX}px);"
			>
				<!-- Inset from the top so the numeral sits under the cables' apex, with
					air above it. -->
				<span
					class="block -translate-x-1/2 font-medium text-foreground/[0.06] leading-none tracking-tighter tabular-nums"
					style="font-size: {height * 0.2}px;"
				>
					{mark.label}
				</span>
			</div>
		{/each}
	{/if}

	{#if cables}
		<svg
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 size-full stroke-foreground/[0.14] [mask-image:linear-gradient(to_bottom,transparent,black_6%,black_94%,transparent)]"
			fill="none"
			stroke-width={1}
		>
			{#each events as cableEvent, i (cableEvent.id)}
				{@const o = i - scroll.current}
				{@const reach = (geometry.cardWidth / 2) * cardScale(o) * CABLE_REACH}
				{@const left = geometry.halfWidth + cardX(o, geometry) - reach}
				{@const right = geometry.halfWidth + cardX(o, geometry) + reach}
				{@const opacity = clamp((CABLE_FADE - Math.abs(o)) / (CABLE_FADE - CABLE_HOLD), 0, 1)}
				<!--
					Lines from the apexes at the top and bottom center to one card's near
					corners. Each ends at the card's vertical center, behind the opaque
					surface, so the visible part stops exactly where it meets the card's top or
					bottom edge and reads as attached there, with no measuring of the card.
				-->
				<g style="opacity: {opacity};">
					<line x1={geometry.halfWidth} y1={0} x2={left} y2={height * CARD_CENTER} />
					<line x1={geometry.halfWidth} y1={0} x2={right} y2={height * CARD_CENTER} />
					<line x1={geometry.halfWidth} y1={height} x2={left} y2={height * CARD_CENTER} />
					<line x1={geometry.halfWidth} y1={height} x2={right} y2={height * CARD_CENTER} />
				</g>
			{/each}
		</svg>
	{/if}

	<!-- The playhead: drawn over the cables so it reads as the line they hang
		from, bright from end to end and fading only at the stage edges. -->
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 text-foreground/80"
		style="background-image: linear-gradient(to bottom, transparent, currentColor 6%, currentColor 94%, transparent);"
	></div>

	{#if ruler}
		{#each gapEvents as gapEvent, i (gapEvent.id)}
			{@const o = i - scroll.current}
			{@const tickRight = cardX(o, geometry) + (geometry.cardWidth * cardScale(o)) / 2}
			{@const tickLeft =
				cardX(o + 1, geometry) - (geometry.cardWidth * cardScale(o + 1)) / 2}
			{@const tickX = (tickRight + tickLeft) / 2}
			{@const spacing = (gap * GAP_TICK_SPAN) / (GAP_TICKS - 1)}
			<!-- The tick group in the gap after card `i`. It sits midway between that
				card's right edge and the next card's left edge; the gap keeps one width
				while the cards move (see `cardX`), so the group only translates. -->
			<div
				aria-hidden="true"
				class="absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center"
				style="top: {CARD_CENTER * 100}%; gap: {spacing - 1}px; transform: translateX({tickX}px);"
			>
				{#each Array.from({ length: GAP_TICKS }) as _tick, tIdx (tIdx)}
					{@const middle = (GAP_TICKS - 1) / 2}
					<span
						class={cn(
							'block w-px rounded-full',
							tIdx === middle ? 'bg-foreground/45' : 'bg-foreground/25'
						)}
						style="height: {geometry.cardWidth * (tIdx === middle ? TICK_TALL : TICK_SHORT)}px;"
					></span>
				{/each}
			</div>
		{/each}
	{/if}

	<ul class="absolute inset-0">
		{#each events as event, i (event.id)}
			{@const o = i - scroll.current}
			{@const active = i === activeIndex}
			<li
				data-slot="timeline-event"
				data-active={active || undefined}
				class="absolute left-1/2"
				style="top: {CARD_CENTER * 100}%; width: {geometry.cardWidth}px; margin-left: {-geometry.cardWidth / 2}px; z-index: {100 - Math.round(Math.abs(o) * 10)}; transform: translateX({cardX(o, geometry)}px) scale({cardScale(o)});"
			>
				<!-- One solid surface holds the label, media and meta, so the cables
					and ruler stop at its edge instead of showing through any part. -->
				<div class="relative -translate-y-1/2">
					<div class="relative overflow-hidden rounded-3xl border border-border bg-card">
						<div class="px-3.5 pt-3 pb-2">
							<p id="{baseId}-{i}-date" class="text-muted-foreground text-xs tabular-nums">
								{formatDateLabel(dates[i])}
							</p>
							<h3
								id="{baseId}-{i}-title"
								class="truncate font-medium text-base text-foreground tracking-tight"
							>
								{event.title}
							</h3>
						</div>
						<div class="px-2">
							<div
								class="aspect-[16/10] overflow-hidden rounded-2xl border border-border bg-background"
							>
								{@render event.media?.()}
							</div>
						</div>
						{#if event.meta}
							<div
								class="flex items-center gap-1.5 px-3.5 py-2.5 text-muted-foreground text-sm tabular-nums"
							>
								{@render event.meta()}
							</div>
						{:else}
							<div class="h-2"></div>
						{/if}
						<div
							aria-hidden="true"
							class="pointer-events-none absolute inset-0 bg-background"
							style="opacity: {SIDE_DIM * Math.min(Math.abs(o), 1)};"
						></div>
					</div>
					<!-- Stretched over the whole card so the media stays valid content
						outside the button and remains readable on its own. -->
					<button
						type="button"
						tabindex={active ? 0 : -1}
						aria-current={active ? 'step' : undefined}
						aria-labelledby="{baseId}-{i}-date {baseId}-{i}-title"
						onclick={() => select(i)}
						onkeydown={(e) => onCardKeyDown(e, i)}
						class="absolute inset-0 cursor-pointer rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-foreground"
					></button>
				</div>
			</li>
		{/each}
	</ul>
</section>
