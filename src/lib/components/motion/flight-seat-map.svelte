<script lang="ts" module>
	export const flightSeatMapMessages = {
		map: 'Seat map',
		row: 'Row',
		aisleColumn: 'Aisle',
		seat: 'Seat {seat}',
		window: 'Window',
		middle: 'Middle',
		aisle: 'Aisle',
		standard: 'Standard',
		'extra-legroom': 'Extra legroom',
		premium: 'Premium',
		available: 'Available',
		taken: 'Taken',
		legend: 'Seat types',
		selectedFor: 'selected for {name}',
		included: 'Included',
		passengers: 'Passengers',
		noSeat: 'No seat yet',
		total: 'Total',
		selected: 'Selected',
		clear: 'Remove seat for {name}',
		announce: 'Seat {seat} selected for {name}',
		announceCleared: 'Seat removed for {name}',
		hint: 'Pick a seat for {name}'
	};

	export type FlightSeatMapMessages = typeof flightSeatMapMessages;

	/** How a seat is sold: a plain seat, one with more room in front, or a premium cabin seat. */
	export type SeatType = 'standard' | 'extra-legroom' | 'premium';

	/** A run of rows that share a seat type and price. */
	export interface SeatSection {
		/** First row number in the section. */
		from: number;
		/** Last row number in the section, inclusive. */
		to: number;
		/** Seat type for every seat in these rows. Default: "standard" */
		type?: SeatType;
		/** Price of each seat in these rows, in the `currency` unit. Leave out or pass 0 for seats included in the fare. */
		price?: number;
	}

	/** The cabin's shape: which seat letters sit where, and which rows exist. */
	export interface SeatMapLayout {
		/** Seat letters from left to right; an empty string marks an aisle, e.g. ["A", "B", "C", "", "D", "E", "F"]. */
		columns: string[];
		/** Row ranges from front to back. Rows not covered by a section are not drawn. */
		sections: SeatSection[];
		/** Rows with an emergency exit beside them, marked in green at both edges of the cabin floor. */
		exitRows?: number[];
		/** Row numbers the airline skips, such as 13. */
		skipRows?: number[];
	}

	/** Someone travelling on the booking who needs a seat. */
	export interface SeatPassenger {
		/** Stable id, used as the key in the selection map. */
		id: string;
		/** Name shown in the switcher, the summary and seat labels. */
		name: string;
	}

	/** Passenger id to seat id (such as "12A"), or null for a passenger without a seat. */
	export type SeatSelection = Record<string, string | null>;

	export interface FlightSeatMapProps {
		/** The cabin layout: seat columns, aisles, sections, exit rows and skipped rows. */
		layout: SeatMapLayout;
		/** Everyone who needs a seat. One passenger makes it a single-seat picker. */
		passengers: SeatPassenger[];
		/** Seat ids that are already taken, such as ["3C", "12A"]. Default: [] */
		taken?: string[];
		/** Selected seats (`bind:value`). */
		value?: SeatSelection;
		/** Selected seats at first, when uncontrolled. Default: {} */
		defaultValue?: SeatSelection;
		/** Called with the whole selection whenever a passenger's seat changes. */
		onChange?: (value: SeatSelection) => void;
		/** ISO 4217 currency code for seat prices. Default: "USD" */
		currency?: string;
		/** How far the cabin floor tips away from the viewer, in degrees. 0 draws it flat from above. Default: 42 */
		tilt?: number;
		/** Play a pop when a head lands in a seat, a flick when a seat is given up, a click when switching passengers and a buzz on a taken seat. Off by default; a `SoundProvider` can mute it app-wide. Default: false */
		sound?: boolean;
		/** Override any built-in string. */
		labels?: Partial<FlightSeatMapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	type Seat = {
		id: string;
		row: number;
		letter: string;
		rowIndex: number;
		col: number;
		type: SeatType;
		price: number;
		position: 'window' | 'middle' | 'aisle';
	};

	type CabinRow = {
		row: number;
		type: SeatType;
		exit: boolean;
		sectionStart: boolean;
		seats: (Seat | null)[];
	};

	function buildCabin(layout: SeatMapLayout) {
		const { columns } = layout;
		const skip = new Set(layout.skipRows);
		const exits = new Set(layout.exitRows);
		const seatCols = columns.flatMap((c, i) => (c ? [i] : []));
		const first = seatCols[0];
		const last = seatCols[seatCols.length - 1];
		const rows: CabinRow[] = [];
		const seats = new Map<string, Seat>();
		for (const section of layout.sections) {
			const type = section.type ?? 'standard';
			for (let n = section.from; n <= section.to; n++) {
				if (skip.has(n)) continue;
				const rowIndex = rows.length;
				const cells = columns.map((letter, i) => {
					if (!letter) return null;
					const position =
						i === first || i === last
							? 'window'
							: columns[i - 1] === '' || columns[i + 1] === ''
								? 'aisle'
								: 'middle';
					const seat: Seat = {
						id: `${n}${letter}`,
						row: n,
						letter,
						rowIndex,
						col: seatCols.indexOf(i),
						type,
						price: section.price ?? 0,
						position
					};
					seats.set(seat.id, seat);
					return seat;
				});
				rows.push({
					row: n,
					type,
					exit: exits.has(n),
					sectionStart: n === section.from && rowIndex > 0,
					seats: cells
				});
			}
		}
		const grid = rows.map((r) => r.seats.filter((s): s is Seat => s !== null));
		return { rows, seats, grid };
	}

	/* -------------------------------------------------------------------------- */
	/* Geometry (px). The cabin is laid out flat, then tipped back in 3D.         */
	/* -------------------------------------------------------------------------- */

	/** Seat footprint on the floor: width across the cabin, depth along it. */
	const SEAT_W = 58;
	const SEAT_D = 52;
	/** Seatback height, and how far a head peeks over it. */
	const BACK_H = 46;
	const PEEK = 19;
	const HEAD = 25;
	const AISLE_W = 42;
	/** Floor margin between the seats and the cabin's edge. */
	const PAD = 30;
	/** How far the rounding at each end of the cabin reaches along it. */
	const END = 110;
	/** Camera distance for the stage's perspective. */
	const PERSPECTIVE = 2400;
	/** Space between rows: more in front of extra legroom rows, which is the point of them. */
	const PITCH: Record<SeatType, number> = { standard: 10, 'extra-legroom': 26, premium: 16 };

	/** The cabin settling into its tilt on entry: a heavy, unhurried, critically
	 * damped glide, slower than any UI spring because it moves the whole scene.
	 * React's spring (90/19/1), mass folded for `svelte/motion`. */
	const CABIN_SETTLE = { stiffness: 90, damping: 19 };

	/** Hair colours for travellers already seated, picked per seat so the cabin looks lived in. */
	const HAIR = ['#2f2a26', '#5b4030', '#a7804f', '#8f8f8f', '#1f1f1f', '#6e3b2a'];

	function hash(value: string) {
		let h = 0;
		for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
		return Math.abs(h);
	}

	function initials(name: string) {
		const parts = name.trim().split(/\s+/);
		return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase();
	}

	/** Seat fabrics, as CSS colours built from the theme so both modes stay in key. */
	const FABRIC: Record<SeatType | 'taken' | 'picked', string> = {
		standard: 'color-mix(in oklab, var(--color-foreground) 22%, var(--color-background))',
		'extra-legroom': 'color-mix(in oklab, var(--color-success) 55%, var(--color-background))',
		premium: 'color-mix(in oklab, var(--color-warning) 62%, var(--color-background))',
		taken: 'color-mix(in oklab, var(--color-foreground) 11%, var(--color-background))',
		picked: 'var(--color-primary)'
	};

	const NAV_KEYS = new Set([
		'ArrowLeft',
		'ArrowRight',
		'ArrowUp',
		'ArrowDown',
		'Home',
		'End',
		'PageUp',
		'PageDown'
	]);

	/** The seat a navigation key lands on from `at`, or undefined at an edge. */
	function stepSeat(grid: Seat[][], at: Seat, key: string, ctrlKey: boolean) {
		const row = grid[at.rowIndex];
		// Up and down keep the seat letter when the next row has it, else the
		// nearest column, so cabins with narrower rows still step cleanly.
		const sameColumn = (r: Seat[] | undefined) =>
			r?.find((s) => s.letter === at.letter) ??
			r?.reduce<Seat | undefined>(
				(best, s) => (!best || Math.abs(s.col - at.col) < Math.abs(best.col - at.col) ? s : best),
				undefined
			);
		switch (key) {
			case 'ArrowLeft':
				return row[row.indexOf(at) - 1];
			case 'ArrowRight':
				return row[row.indexOf(at) + 1];
			case 'ArrowUp':
				return sameColumn(grid[at.rowIndex - 1]);
			case 'ArrowDown':
				return sameColumn(grid[at.rowIndex + 1]);
			case 'Home':
				return ctrlKey ? grid[0]?.[0] : row[0];
			case 'End':
				return ctrlKey ? grid[grid.length - 1]?.at(-1) : row.at(-1);
			case 'PageUp':
				return sameColumn(grid[Math.max(at.rowIndex - 5, 0)]);
			case 'PageDown':
				return sameColumn(grid[Math.min(at.rowIndex + 5, grid.length - 1)]);
			default:
				return undefined;
		}
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { untrack, type Snippet } from 'svelte';
	import { SPRING_PANEL, SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { buzzSound } from '../../sounds/buzz';
	import { dismissSound } from '../../sounds/dismiss';
	import { popSound } from '../../sounds/pop';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	type SeatKind = 'available' | 'taken' | 'mine' | 'other';

	/** Skin tones for the ears of travellers already seated. */
	const SKIN = ['#e3b48f', '#c68d64', '#8d5a3b', '#f0c9a8', '#5f3a26'];

	const EMPTY: SeatSelection = {};
	const NO_TAKEN: string[] = [];

	let {
		layout,
		passengers,
		taken = NO_TAKEN,
		value: valueProp = $bindable(),
		defaultValue = EMPTY,
		onChange,
		currency = 'USD',
		tilt = 42,
		sound = false,
		labels,
		class: className
	}: FlightSeatMapProps = $props();

	const t = useMessages('flightSeatMap', flightSeatMapMessages, () => labels);
	const loc = useLocale();
	const reduce = useReducedMotion();
	const baseUid = untrack(() => `beui-seat-${Math.random().toString(36).slice(2, 10)}`);

	let internalSelection = $state<SeatSelection>(untrack(() => defaultValue));
	const selection = $derived(valueProp === undefined ? internalSelection : valueProp);
	function commitSelection(next: SeatSelection) {
		if (valueProp === undefined) internalSelection = next;
		else valueProp = next;
		onChange?.(next);
	}

	const cabin = $derived(buildCabin(layout));
	const takenSet = $derived(new Set(taken));
	const playPick = useSound(popSound, { enabled: () => sound });
	const playClear = useSound(dismissSound, { enabled: () => sound });
	const playSwitch = useSound(selectSound, { enabled: () => sound });
	const playTaken = useSound(buzzSound, { enabled: () => sound, volume: 0.6 });

	const formatMoney = $derived.by(() => {
		const format = new Intl.NumberFormat(loc.locale ?? 'en-US', {
			style: 'currency',
			currency,
			maximumFractionDigits: 0
		});
		return (price: number) => format.format(price);
	});
	const money = (price: number) => (price > 0 ? formatMoney(price) : t('included'));

	// Seat id to the passenger sitting there.
	const occupant = $derived.by(() => {
		const map = new Map<string, SeatPassenger>();
		for (const p of passengers) {
			const seat = selection[p.id];
			if (seat) map.set(seat, p);
		}
		return map;
	});

	// Who is being seated. Falls back to the first passenger without a seat
	// when the chosen one leaves the list.
	let activeId = $state<string | null>(null);
	const active = $derived(
		passengers.find((p) => p.id === activeId) ??
			passengers.find((p) => !selection[p.id]) ??
			passengers[0]
	);

	// The roving tab stop, held as the seat id. Resolved during render: the
	// cursor, else the active passenger's seat, else the first free seat.
	let cursor = $state<string | null>(null);
	const firstFree = $derived(
		cabin.grid.flat().find((s) => !takenSet.has(s.id) && !occupant.has(s.id)) ?? cabin.grid[0]?.[0]
	);
	const activeSeat = $derived(active ? selection[active.id] : null);
	const tabStop = $derived(
		cursor && cabin.seats.has(cursor)
			? cursor
			: activeSeat && cabin.seats.has(activeSeat)
				? activeSeat
				: (firstFree?.id ?? null)
	);

	let announcement = $state('');
	let gridEl = $state<HTMLDivElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let planeEl = $state<HTMLDivElement | null>(null);
	let hullEl = $state<HTMLDivElement | null>(null);

	// 3D transforms leave layout alone, so the stage takes the height the
	// tipped plane really covers on screen, worked out from its flat size.
	let frame = $state<{ fit: number; height: number } | null>(null);
	$effect(() => {
		const stage = stageEl;
		const plane = planeEl;
		const hull = hullEl;
		if (!stage || !plane || !hull) return;
		const measure = () => {
			const fit =
				hull.offsetWidth > 0 ? Math.min(1, (stage.clientWidth - 16) / hull.offsetWidth) : 1;
			const h = plane.offsetHeight;
			const theta = (tilt * Math.PI) / 180;
			const height =
				Math.ceil((h * fit * Math.cos(theta) * PERSPECTIVE) / (PERSPECTIVE + h * Math.sin(theta))) +
				36;
			if (frame && frame.fit === fit && frame.height === height) return;
			frame = { fit, height };
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(stage);
		observer.observe(plane);
		return () => observer.disconnect();
	});

	// The cabin tips into place and the seats stand up once it is on screen.
	const inView = useInView(() => stageEl, { once: true, amount: 0.25 });
	let intro = $state<'waiting' | 'running' | 'done'>(
		untrack(() => (reduce.current ? 'done' : 'waiting'))
	);
	const introSpan = $derived(cabin.rows.length * 0.045 + 0.7);
	const risen = $derived(intro !== 'waiting');

	$effect(() => {
		if (reduce.current && intro !== 'done') intro = 'done';
	});
	$effect(() => {
		if (!reduce.current && inView.current && intro === 'waiting') intro = 'running';
	});
	$effect(() => {
		if (intro !== 'running') return;
		const id = setTimeout(() => (intro = 'done'), introSpan * 1000);
		return () => clearTimeout(id);
	});

	// The cabin settles from a steeper angle while its seats stand up.
	const rotateSpring = new Spring(untrack(() => (reduce.current ? tilt : tilt + 20)), CABIN_SETTLE);
	$effect(() => {
		if (intro !== 'waiting') rotateSpring.target = tilt;
	});

	const assign = (seat: Seat) => {
		if (!active) return;
		if (takenSet.has(seat.id)) {
			playTaken();
			return;
		}
		const holder = occupant.get(seat.id);
		if (holder && holder.id !== active.id) {
			playSwitch();
			activeId = holder.id;
			return;
		}
		if (holder?.id === active.id) {
			playClear();
			commitSelection({ ...selection, [active.id]: null });
			announcement = t('announceCleared', { name: active.name });
			return;
		}
		playPick();
		const next = { ...selection, [active.id]: seat.id };
		commitSelection(next);
		announcement = t('announce', { seat: seat.id, name: active.name });
		// Move on to the next passenger still waiting for a seat.
		const start = passengers.findIndex((p) => p.id === active.id);
		const waiting = [...passengers.slice(start + 1), ...passengers.slice(0, start)].find(
			(p) => !next[p.id]
		);
		activeId = waiting?.id ?? active.id;
	};

	const clearPassenger = (passenger: SeatPassenger) => {
		playClear();
		commitSelection({ ...selection, [passenger.id]: null });
		activeId = passenger.id;
		announcement = t('announceCleared', { name: passenger.name });
	};

	// A key moved the cursor: move focus to its seat after the commit.
	let focusNext = false;
	$effect(() => {
		const stop = tabStop;
		if (!focusNext || !stop || !gridEl?.contains(document.activeElement)) return;
		focusNext = false;
		const buttons = gridEl.querySelectorAll<HTMLButtonElement>('[data-seat]');
		Array.from(buttons)
			.find((button) => button.dataset.seat === stop)
			?.focus();
	});

	const onKeyDown = (event: KeyboardEvent) => {
		if (!NAV_KEYS.has(event.key)) return;
		event.preventDefault();
		const { key, ctrlKey } = event;
		// The focused seat is where the keys start from.
		const targetEl = event.target instanceof HTMLElement ? event.target : null;
		const origin = targetEl?.closest<HTMLElement>('[data-seat]')?.dataset.seat;
		focusNext = true;
		// Steps from the focused seat first; rapid keys then step from the
		// cursor the previous key left behind.
		const from =
			cursor && cursor !== tabStop && cabin.seats.has(cursor) ? cursor : (origin ?? tabStop);
		const at = from ? cabin.seats.get(from) : undefined;
		if (!at) return;
		cursor = stepSeat(cabin.grid, at, key, ctrlKey)?.id ?? at.id;
	};

	const seatName = (seat: Seat) => {
		const holder = occupant.get(seat.id);
		const status = takenSet.has(seat.id)
			? t('taken')
			: holder
				? t('selectedFor', { name: holder.name })
				: t('available');
		return [t('seat', { seat: seat.id }), t(seat.position), t(seat.type), money(seat.price), status].join(
			', '
		);
	};

	const total = $derived(
		passengers.reduce((sum, p) => {
			const seat = selection[p.id];
			return sum + (seat ? (cabin.seats.get(seat)?.price ?? 0) : 0);
		}, 0)
	);
	const seatTypes = $derived(Array.from(new Set(cabin.rows.map((r) => r.type))));
	const firstAisle = $derived(layout.columns.indexOf(''));

	// Seatback stand-up: one spring per seat, row by row during the intro.
	const panelOpts = {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	};
	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const backSprings = new Map<string, Spring<number>>();
	function backSpringFor(seatId: string): Spring<number> {
		let spring = backSprings.get(seatId);
		if (!spring) {
			spring = new Spring(0, swapOpts);
			backSprings.set(seatId, spring);
		}
		return spring;
	}

	$effect(() => {
		const isRisen = risen;
		const isRunning = intro === 'running';
		const isReduce = reduce.current;
		const currentOccupant = occupant;
		const currentActiveId = active?.id;
		const timers: ReturnType<typeof setTimeout>[] = [];
		for (const seat of cabin.grid.flat()) {
			const holder = currentOccupant.get(seat.id);
			const kind: SeatKind = takenSet.has(seat.id)
				? 'taken'
				: holder
					? holder.id === currentActiveId
						? 'mine'
						: 'other'
					: 'available';
			// Seats lie flat until the cabin comes into view, then stand row by
			// row. Your own seat reclines a little.
			const upright = kind === 'mine' ? -102 : -90;
			const spring = backSpringFor(seat.id);
			const opts = isRunning ? panelOpts : swapOpts;
			spring.stiffness = opts.stiffness;
			spring.damping = opts.damping;
			const target = isRisen ? upright : 0;
			if (isReduce) {
				void spring.set(target, { instant: true });
			} else if (isRunning) {
				const delay = seat.rowIndex * 45;
				if (delay > 0) {
					timers.push(setTimeout(() => (spring.target = target), delay));
				} else {
					spring.target = target;
				}
			} else {
				spring.target = target;
			}
		}
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});

	function ringExpand(_node: HTMLElement) {
		return {
			duration: 700,
			easing: easeOut,
			css: (tt: number) => `opacity: ${0.9 * (1 - tt)}; transform: scale(${0.7 + 1.2 * tt});`
		};
	}
	function ringShrink(_node: HTMLElement) {
		return { duration: 0, css: () => 'opacity: 0;' };
	}
	function holderIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 150 : 280,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * (HEAD + 4)}px);`
		};
	}
	function holderOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 150 : 160,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * (HEAD + 4)}px);`
		};
	}
	function seatSummaryInOut(_node: HTMLElement, params: { reduce: boolean; entering: boolean }) {
		const entering = params.entering;
		return {
			duration: params.reduce ? 0 : entering ? 200 : 120,
			easing: easeOut,
			// Outro `t` runs 1 -> 0 from the settled frame, so `t` itself is the
			// visible amount in both directions.
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * (entering ? 6 : -6)}px); filter: blur(${(1 - tt) * 4}px);`
		};
	}
</script>

{#snippet exitMark(side: 'left' | 'right', offset: number)}
	<span
		aria-hidden="true"
		class="absolute w-[6px] rounded-full bg-success/80 shadow-[0_0_10px_color-mix(in_oklab,var(--color-success)_60%,transparent)]"
		style="top: {offset + 4}px; height: {SEAT_D - 8}px; {side}: {-PAD + 10}px;"
	></span>
{/snippet}

{#snippet strangerHead(seed: number)}
	{@const hair = HAIR[seed % HAIR.length]}
	{@const skin = SKIN[(seed >> 3) % SKIN.length]}
	<span
		class="absolute top-0 left-1/2 block -translate-x-1/2"
		style="width: {HEAD + 6}px; height: {HEAD}px;"
	>
		<span
			class="absolute top-[44%] left-0 block size-[7px] rounded-full"
			style="background: {skin};"
		></span>
		<span
			class="absolute top-[44%] right-0 block size-[7px] rounded-full"
			style="background: {skin};"
		></span>
		<span
			class="absolute inset-x-[3px] inset-y-0 block rounded-[46%_46%_42%_42%]"
			style="background: radial-gradient(circle at 50% 28%, color-mix(in oklab, {hair} 72%, white), {hair} 62%, color-mix(in oklab, {hair} 80%, black));"
		></span>
	</span>
{/snippet}

{#snippet seatBackShell(fabric: string, premium: boolean, lit: boolean, uid: string)}
	{@const w = SEAT_W - 2}
	{@const h = BACK_H}
	{@const mid = w / 2}
	{@const backrest = `M3.5 ${h} L2 13 C2 4.5 7.5 1 15 1 L${w - 15} 1 C${w - 7.5} 1 ${w - 2} 4.5 ${w - 2} 13 L${w - 3.5} ${h} Z`}
	{@const shell = `M6 ${h} L5 18 C5 14.5 7.5 13 11 13 L${w - 11} 13 C${w - 7.5} 13 ${w - 5} 14.5 ${w - 5} 18 L${w - 6} ${h} Z`}
	{@const headrest = `M${mid - 19} 4.5 C${mid - 19} 2.8 ${mid - 17.5} 2 ${mid - 15} 2 L${mid + 15} 2 C${mid + 17.5} 2 ${mid + 19} 2.8 ${mid + 19} 4.5 L${mid + 19} 9.5 C${mid + 19} 11.5 ${mid + 17.5} 12 ${mid + 15.5} 11.5 L${mid + 12} 10.5 L${mid - 12} 10.5 L${mid - 15.5} 11.5 C${mid - 17.5} 12 ${mid - 19} 11.5 ${mid - 19} 9.5 Z`}
	{@const plastic = `color-mix(in oklab, ${fabric} 38%, var(--color-background))`}
	<svg
		aria-hidden="true"
		width={w}
		height={h}
		viewBox="0 0 {w} {h}"
		class="block overflow-visible"
	>
		<defs>
			<linearGradient id={`${uid}-fabric`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color={`color-mix(in oklab, ${fabric} 75%, white)`} />
				<stop offset="0.3" stop-color={fabric} />
				<stop offset="1" stop-color={`color-mix(in oklab, ${fabric} 62%, black)`} />
			</linearGradient>
			<linearGradient id={`${uid}-shell`} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color={`color-mix(in oklab, ${plastic} 86%, white)`} />
				<stop offset="1" stop-color={`color-mix(in oklab, ${plastic} 78%, black)`} />
			</linearGradient>
			<linearGradient id={`${uid}-side`} x1="0" y1="0" x2="1" y2="0">
				<stop offset="0" stop-color="black" stop-opacity="0.3" />
				<stop offset="0.14" stop-color="black" stop-opacity="0" />
				<stop offset="0.86" stop-color="black" stop-opacity="0" />
				<stop offset="1" stop-color="black" stop-opacity="0.3" />
			</linearGradient>
		</defs>
		<path d={backrest} fill={`url(#${uid}-fabric)`} />
		<path d={backrest} fill={`url(#${uid}-side)`} />
		<path
			d={`M4.5 12 C4.5 5.5 9 3 15 3 L${w - 15} 3 C${w - 9} 3 ${w - 4.5} 5.5 ${w - 4.5} 12`}
			fill="none"
			stroke="white"
			stroke-opacity="0.4"
		/>
		<path
			d={headrest}
			fill={`color-mix(in oklab, ${fabric} 88%, white)`}
			stroke="black"
			stroke-opacity="0.18"
			stroke-width={0.75}
		/>
		<rect
			x={mid - 11}
			y={3.4}
			width={22}
			height={6}
			rx={2}
			fill="white"
			fill-opacity={premium ? 0.92 : 0.55}
		/>
		<path d={shell} fill={`url(#${uid}-shell)`} />
		<path d={shell} fill={`url(#${uid}-side)`} />
		<path
			d={`M5.5 16.5 C5.5 14.5 8 13.5 11 13.5 L${w - 11} 13.5 C${w - 8} 13.5 ${w - 5.5} 14.5 ${w - 5.5} 16.5`}
			fill="none"
			stroke="white"
			stroke-opacity="0.3"
		/>
		<rect
			x={mid - 10.5}
			y={16}
			width={21}
			height={13}
			rx={2.4}
			fill="#16181d"
			stroke="black"
			stroke-opacity="0.35"
			stroke-width={0.75}
		/>
		{#if lit}
			<rect
				x={mid - 9}
				y={17.4}
				width={18}
				height={10.2}
				rx={1.4}
				fill="var(--color-primary)"
			/>
			<rect x={mid - 9} y={17.4} width={18} height={4} rx={1.4} fill="white" fill-opacity="0.25" />
		{:else}
			<rect x={mid - 9} y={17.4} width={18} height={10.2} rx={1.4} fill="#0a0c10" />
			<path
				d={`M${mid - 6} ${27.2} L${mid + 1.5} ${17.8} L${mid + 4.5} ${17.8} L${mid - 3} ${27.2} Z`}
				fill="white"
				fill-opacity="0.09"
			/>
		{/if}
		<rect
			x={mid - 16}
			y={31}
			width={32}
			height={8.5}
			rx={2}
			fill="black"
			fill-opacity="0.07"
			stroke="black"
			stroke-opacity="0.24"
			stroke-width={0.75}
		/>
		<rect x={mid - 3.5} y={30} width={7} height={2.6} rx={1} fill="black" fill-opacity="0.5" />
		<path
			d={`M${mid - 15} ${h - 4.5} Q${mid} ${h - 2.5} ${mid + 15} ${h - 4.5}`}
			fill="none"
			stroke="black"
			stroke-opacity="0.28"
			stroke-width={0.9}
		/>
		<path
			d={`M${mid - 15} ${h - 3.5} Q${mid} ${h - 1.5} ${mid + 15} ${h - 3.5}`}
			fill="none"
			stroke="white"
			stroke-opacity="0.18"
			stroke-width={0.75}
		/>
	</svg>
{/snippet}

{#snippet seatView(
	seat: Seat,
	kind: SeatKind,
	holderLabel: string | undefined,
	label: string,
	tip: Snippet,
	tabIndexValue: number,
	onPickSeat: () => void,
	onFocusSeat: () => void
)}
	{@const uid = `${baseUid}-${seat.id}`}
	{@const fabric = kind === 'taken' ? FABRIC.taken : kind === 'mine' ? FABRIC.picked : FABRIC[seat.type]}
	{@const back = backSpringFor(seat.id)}
	<Tooltip content={tip} sideOffset={14} arrow class="rounded-xl px-3 py-2 whitespace-nowrap">
		<button
			type="button"
			data-seat={seat.id}
			tabindex={tabIndexValue}
			aria-label={label}
			aria-disabled={kind === 'taken' || undefined}
			onclick={onPickSeat}
			onfocus={onFocusSeat}
			class={cn(
				'group relative block shrink-0 outline-none transform-3d',
				kind === 'taken' ? 'cursor-not-allowed' : 'cursor-pointer'
			)}
			style="width: {SEAT_W}px; height: {SEAT_D}px;"
		>
			<span
				aria-hidden="true"
				class="absolute inset-x-[2px] top-[6px] -bottom-[3px] rounded-[10px] bg-black/30 blur-[3px]"
			></span>
			<span
				aria-hidden="true"
				class="absolute inset-x-[5px] top-[3px] bottom-[2px] overflow-hidden rounded-[10px] transition-[background] duration-200"
				style="background: linear-gradient(180deg, color-mix(in oklab, {fabric} 78%, white), {fabric} 60%, color-mix(in oklab, {fabric} 82%, black));"
			>
				<span class="absolute inset-x-[4px] top-[38%] block h-px bg-black/15"></span>
				<span class="absolute inset-x-[4px] top-[2px] block h-px bg-white/40"></span>
			</span>
			<!-- A ring spreads across the floor when a passenger lands in the seat. -->
			{#if kind === 'mine' && !reduce.current}
				{#key holderLabel}
					<span
						aria-hidden="true"
						in:ringExpand
						out:ringShrink
						class="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-primary"
					></span>
				{/key}
			{/if}
			{#each ['left-0', 'right-0'] as edge (edge)}
				<span
					aria-hidden="true"
					class={cn(
						'absolute top-[6px] bottom-[1px] block w-[6px] overflow-hidden rounded-full shadow-[0_2px_3px_rgb(0_0_0/0.3)]',
						edge
					)}
					style="transform: translateZ(10px); background: linear-gradient(90deg, color-mix(in oklab, var(--color-foreground) 34%, var(--color-background)), color-mix(in oklab, var(--color-foreground) 52%, var(--color-background)) 50%, color-mix(in oklab, var(--color-foreground) 30%, var(--color-background)));"
				>
					<span class="absolute inset-x-0 top-0 block h-[9px] rounded-full bg-black/35"></span>
				</span>
			{/each}
			<span
				aria-hidden="true"
				class="absolute inset-x-[1px] bottom-0 block origin-bottom"
				style="height: {BACK_H + PEEK}px; transform: rotateX({back.current}deg);"
			>
				{#if kind === 'taken'}
					{@render strangerHead(hash(seat.id))}
				{/if}
				{#if holderLabel}
					{#key holderLabel}
						<span
							in:holderIn={{ reduce: reduce.current }}
							out:holderOut={{ reduce: reduce.current }}
							class={cn(
								'absolute top-0 left-1/2 flex -ml-[12.5px] items-center justify-center rounded-full text-[9px] leading-none font-bold',
								kind === 'mine'
									? 'bg-background text-primary ring-2 ring-primary'
									: 'bg-primary text-primary-foreground'
							)}
							style="width: {HEAD}px; height: {HEAD}px;"
						>
							{holderLabel}
						</span>
					{/key}
				{/if}
				<span
					class={cn(
						'absolute inset-x-0 bottom-0 block rounded-t-[14px] rounded-b-[4px] transition-shadow duration-200',
						kind === 'mine' &&
							'shadow-[0_0_20px_color-mix(in_oklab,var(--color-primary)_50%,transparent)]',
						'group-focus-visible:ring-2 group-focus-visible:ring-muted-foreground group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background'
					)}
					style="height: {BACK_H}px;"
				>
					{@render seatBackShell(fabric, seat.type === 'premium', kind === 'mine', uid)}
				</span>
			</span>
		</button>
	</Tooltip>
{/snippet}

{#snippet passengerBody(
	passenger: SeatPassenger,
	seat: Seat | undefined,
	isActive: boolean,
	switcher: boolean
)}
	<span
		aria-hidden="true"
		class={cn(
			'flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold transition-colors duration-200',
			isActive && switcher ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
		)}
	>
		{initials(passenger.name)}
	</span>
	<span class="min-w-0 flex-1">
		<span class="block truncate font-medium">{passenger.name}</span>
		<span class="block truncate text-xs text-muted-foreground">
			{seat
				? `${t(seat.position)}, ${t(seat.type)}`
				: isActive
					? t('hint', { name: passenger.name.split(' ')[0] ?? passenger.name })
					: t('noSeat')}
		</span>
	</span>
	{#if seat}
		{#key seat.id}
			<span
				in:seatSummaryInOut={{ reduce: reduce.current, entering: true }}
				out:seatSummaryInOut={{ reduce: reduce.current, entering: false }}
				class="text-right"
			>
				<span class="block font-semibold tabular-nums">{seat.id}</span>
				<span class="block text-xs tabular-nums text-muted-foreground">{money(seat.price)}</span>
			</span>
		{/key}
	{/if}
{/snippet}

<div
	class={cn('@container w-full text-sm', className)}
	style="--hull: color-mix(in oklab, var(--color-foreground) 5%, var(--color-background)); --floor: color-mix(in oklab, var(--color-foreground) 9%, var(--color-background));"
>
	<!-- Narrow: passengers above the cabin. Wide: cabin on the left, passengers beside it. -->
	<div class="grid grid-cols-1 items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_17rem] @3xl:gap-x-6">
		<div class="flex min-w-0 flex-col items-center gap-3 @3xl:col-start-1 @3xl:row-start-1">
			<!-- The stage: the camera sits at its bottom edge, behind the rear. -->
			<div
				bind:this={stageEl}
				class="relative w-full overflow-x-clip"
				style="height: {frame?.height}px; perspective: {PERSPECTIVE}px; perspective-origin: 50% 100%; visibility: {frame
					? 'visible'
					: 'hidden'};"
			>
				<div
					bind:this={planeEl}
					class="absolute bottom-4 left-1/2 transform-3d"
					style="transform: translateX(-50%) scale({frame?.fit ?? 1}) rotateX({rotateSpring.current}deg); transform-origin: 50% 100%;"
				>
					<span
						aria-hidden="true"
						class="absolute inset-x-6 inset-y-24 rounded-full bg-foreground/15 blur-[10px]"
						style="transform: translateZ(-70px);"
					></span>
					<div
						bind:this={hullEl}
						class="relative border border-foreground/20 transform-3d"
						style="border-radius: 50% / {END}px; padding-inline: {PAD}px; padding-block: {Math.round(
							END * 0.62
						)}px; background: var(--hull);"
					>
						<div
							bind:this={gridEl}
							role="grid"
							aria-label={t('map')}
							tabindex={-1}
							onkeydown={onKeyDown}
							class="relative transform-3d select-none"
						>
							<span
								aria-hidden="true"
								class="absolute inset-y-0"
								style="left: {layout.columns.slice(0, firstAisle).filter(Boolean).length *
									(SEAT_W + 4)}px; width: {AISLE_W}px; background: var(--floor);"
							></span>
							<!-- svelte-ignore a11y_no_static_element_interactions -->
							<div role="row" class="flex gap-1 pb-1">
								{#each layout.columns as letter, i (i)}
									<span
										role="columnheader"
										class="flex shrink-0 items-end justify-center text-[11px] font-semibold text-muted-foreground"
										style="width: {letter ? SEAT_W : AISLE_W}px;"
									>
										{#if letter}
											{letter}
										{:else}
											<span class="sr-only"
												>{i === firstAisle ? t('row') : t('aisleColumn')}</span
											>
										{/if}
									</span>
								{/each}
							</div>
							{#each cabin.rows as row (row.row)}
								{@const rowTop = PITCH[row.type] + (row.sectionStart ? 14 : 0)}
								<!-- svelte-ignore a11y_no_static_element_interactions -->
								<div
									role="row"
									data-row={row.row}
									class="relative flex gap-1 transform-3d"
									style="padding-top: {rowTop}px;"
								>
									{#if row.exit}
										{@render exitMark('left', rowTop)}
										{@render exitMark('right', rowTop)}
									{/if}
									{#each row.seats as seat, i (i)}
										{#if !seat}
											{#if i === firstAisle}
												<span
													role="rowheader"
													class="flex shrink-0 items-center justify-center text-[11px] font-semibold tabular-nums text-muted-foreground"
													style="width: {AISLE_W}px; height: {SEAT_D}px;"
												>
													{row.row}
												</span>
											{:else}
												<span
													role="gridcell"
													class="shrink-0"
													style="width: {AISLE_W}px;"
												></span>
											{/if}
										{:else}
											{@const holder = occupant.get(seat.id)}
											{@const kind: SeatKind = takenSet.has(seat.id)
												? 'taken'
												: holder
													? holder.id === active?.id
														? 'mine'
														: 'other'
													: 'available'}
											{#snippet seatTip()}
												<span class="flex flex-col gap-0.5">
													<span class="flex items-baseline justify-between gap-4">
														<span class="font-semibold">{t('seat', { seat: seat.id })}</span>
														<span class="tabular-nums text-muted-foreground">
															{kind === 'taken'
																? t('taken')
																: holder
																	? holder.name
																	: money(seat.price)}
														</span>
													</span>
													<span class="font-normal text-muted-foreground">
														{t(seat.position)} · {t(seat.type)}
													</span>
												</span>
											{/snippet}
											<div role="gridcell" aria-selected={Boolean(holder)} class="transform-3d">
												{@render seatView(
													seat,
													kind,
													holder ? initials(holder.name) : undefined,
													seatName(seat),
													seatTip,
													seat.id === tabStop ? 0 : -1,
													() => {
														cursor = seat.id;
														assign(seat);
													},
													() => (cursor = seat.id)
												)}
											</div>
										{/if}
									{/each}
								</div>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<ul
				aria-label={t('legend')}
				class="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground"
			>
				{#each seatTypes as seatType (seatType)}
					<li class="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							class="size-3 rounded-[4px]"
							style="background: {FABRIC[seatType]};"
						></span>
						{t(seatType)}
					</li>
				{/each}
				<li class="flex items-center gap-1.5">
					<span aria-hidden="true" class="size-3 rounded-[4px] bg-primary"></span>
					{t('selected')}
				</li>
				<li class="flex items-center gap-1.5">
					<span
						aria-hidden="true"
						class="size-3 rounded-[4px]"
						style="background: {FABRIC.taken};"
					></span>
					{t('taken')}
				</li>
			</ul>
		</div>

		<div class="min-w-0 @3xl:sticky @3xl:top-4 @3xl:col-start-2 @3xl:row-start-1 @max-3xl:row-start-1">
			<div class="overflow-hidden rounded-2xl border border-border">
				<ul aria-label={t('passengers')} class="divide-y divide-border">
					{#each passengers as passenger (passenger.id)}
						{@const seat = selection[passenger.id]
							? cabin.seats.get(selection[passenger.id] as string)
							: undefined}
						{@const isActive = passenger.id === active?.id}
						{@const switcher = passengers.length > 1}
						{#snippet clearTip()}{t('clear', { name: passenger.name })}{/snippet}
						<li
							class={cn(
								'flex h-14 items-center gap-1 pr-2 transition-colors duration-200',
								isActive && switcher && 'bg-primary/[0.06]'
							)}
						>
							<!-- Picking a row makes that passenger the one being seated. -->
							{#if switcher}
								<button
									type="button"
									aria-pressed={isActive}
									onclick={() => {
										if (!isActive) playSwitch();
										activeId = passenger.id;
									}}
									class="flex min-w-0 flex-1 items-center gap-2.5 self-stretch pr-1 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-muted-foreground"
								>
									{@render passengerBody(passenger, seat, isActive, switcher)}
								</button>
							{:else}
								<span class="flex min-w-0 flex-1 items-center gap-2.5 pr-1 pl-3">
									{@render passengerBody(passenger, seat, isActive, switcher)}
								</span>
							{/if}
							{#if seat}
								<Tooltip content={clearTip}>
									<button
										type="button"
										aria-label={t('clear', { name: passenger.name })}
										onclick={() => clearPassenger(passenger)}
										class="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-muted-foreground focus-visible:outline-none"
									>
										<X aria-hidden="true" class="size-3.5" />
									</button>
								</Tooltip>
							{/if}
						</li>
					{/each}
				</ul>
				<div class="flex items-center justify-between border-t border-border px-3 py-2.5">
					<span class="text-muted-foreground">{t('total')}</span>
					<span class="font-semibold tabular-nums">{formatMoney(total)}</span>
				</div>
			</div>
		</div>
	</div>
	<div aria-live="polite" class="sr-only">
		{announcement}
	</div>
</div>
