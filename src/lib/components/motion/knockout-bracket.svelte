<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const knockoutBracketMessages = {
		label: 'Tournament bracket',
		previousRound: 'Previous round',
		nextRound: 'Next round',
		showing: 'Showing {rounds}',
		thirdPlace: 'Third place play-off',
		tbd: 'TBD',
		fullTime: 'FT',
		fullTimePenalties: 'FT (P)',
		sideScore: '{team} {score}',
		sideScorePenalties: '{team} {score} ({penalties} on penalties)',
		matchResult: '{round}: {home}, {away}',
		matchVersus: '{round}: {home} versus {away}',
		winner: '{team} won'
	};

	export type KnockoutBracketMessages = typeof knockoutBracketMessages;

	type Translate = (
		key: keyof KnockoutBracketMessages,
		values?: Record<string, string | number>
	) => string;

	export type Team = {
		/** Team name shown on the card. */
		name: string;
		/**
		 * Any square image URL - club crest, org mark, player photo. Wins over `code`.
		 * Drawn as-is on the card surface, so a transparent-background mark inked for
		 * one theme disappears in the other: ship artwork that reads on both, or pick
		 * the URL yourself from your theme state.
		 */
		logo?: string;
		/** ISO 3166-1 alpha-2 code, loaded from flagcdn.com (England is gb-eng). Used when `logo` is absent. */
		code?: string;
	};

	export type MatchSide = {
		/** null renders a TBD slot with a shield icon. */
		team: Team | null;
		/** Goals or points shown beside the team. null leaves it blank for an unplayed match. */
		score: number | null;
		/** Present on both sides to render Google-style shootout scores - 1 (3). */
		penalties?: number | null;
	};

	export type Match = {
		/** Unique key for the match card. */
		id: string;
		/** Kick-off day, already formatted. Omit it and the card drops the date row. */
		date?: string;
		/** Kick-off time, already formatted, shown after the date. */
		time?: string;
		/** Omit it and a match with a `winner` counts as finished. */
		status?: 'finished' | 'upcoming';
		/** The team and score on the card's top row. */
		home: MatchSide;
		/** The team and score on the card's bottom row. */
		away: MatchSide;
		/** Decides the marker and which side dims. */
		winner?: 'home' | 'away';
		/** Replaces the derived result chip ("FT", "FT (P)") - e.g. "AET", "BO5", "Forfeit". */
		badge?: string;
	};

	export type Round = {
		/** Shown as the column header - "Round of 32", "Upper bracket final", "Last 8". */
		name: string;
		/** Matches in this column, top to bottom, half as many as the round before. */
		matches: Match[];
	};

	export interface KnockoutBracketProps {
		/**
		 * The whole draw, ordered widest round first. Any single-elimination
		 * tournament fits: each round holds half the matches of the one before it
		 * (16 → 8 → 4 → 2 → 1) and `rounds[r].matches[k]` is fed by matches `2k` and
		 * `2k + 1` of the round before it. Two rounds are enough.
		 */
		rounds: Round[];
		/** Round shown as the leftmost column on mount. Defaults to 1, clamped to the valid range. */
		initialRound?: number;
		/** Third place play-off, rendered under the bracket instead of inside it. */
		thirdPlace?: Match;
		/** Heading over `thirdPlace`. Defaults to the `thirdPlace` message ("Third place play-off"). */
		thirdPlaceLabel?: string;
		/** Override any built-in string. */
		labels?: Partial<KnockoutBracketMessages>;
		/** Classes merged onto the root scroll container. */
		class?: string;
	}

	// Card geometry drives the whole computed layout - every later match sits at the
	// exact vertical midpoint of its two feeders, so pairs line up with connectors.
	// Keep CARD_H in sync with the card's internal spacing.
	const CARD_W = 250;
	const CARD_H = 124;
	// Pocket (20) + stem (20) - matches the CSS `]` connector geometry.
	const GAP_X = 40;
	const GAP_Y = 20;
	const COL_W = CARD_W + GAP_X;
	const ROW = CARD_H + GAP_Y;
	const VISIBLE_COLS = 3;
	const CONNECTOR_POCKET = 20;
	const CONNECTOR_STEM = GAP_X - CONNECTOR_POCKET;
	// Tall enough for 44px chevron hit areas without clipping the focus ring.
	const HEADER_H = 44;
	// Breathing room baked into the computed layout so the base column isn't flush
	// against the clip edge and connector nubs aren't shaved off.
	const PAD_X = 8;
	const PAD_Y = 12;

	const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

	// Column x-offset and window test - shared by the render pass and the layout
	// computation so the two can't drift.
	const colX = (r: number, page: number) => PAD_X + (r - page) * COL_W;
	const isInWindow = (r: number, page: number, visibleCols: number) =>
		r >= page && r < page + visibleCols;

	type Connector = {
		key: string;
		/** Feeder card right edge - left of the `]` pocket. */
		x: number;
		/** Top feeder center Y. */
		y: number;
		/** Distance between the two feeder centers. */
		height: number;
		visible: boolean;
	};

	/** A `logo` is used as given; a country `code` loads a flag from flagcdn.com. */
	const crestSrc = (team: Team) =>
		team.logo ?? (team.code ? `https://flagcdn.com/w80/${team.code}.png` : null);

	/** Two-letter stand-in when a team has no artwork - "Real Madrid" → RM.
	 * Spread, not `word[0]`: an emoji or astral first character is a surrogate pair
	 * and indexing it renders a replacement glyph. */
	const initials = (name: string) =>
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => [...word][0])
			.join('')
			.toUpperCase();

	function sideLabel(side: MatchSide, t: Translate) {
		const team = side.team?.name ?? t('tbd');
		if (side.score == null) return team;
		return side.penalties != null
			? t('sideScorePenalties', { team, score: side.score, penalties: side.penalties })
			: t('sideScore', { team, score: side.score });
	}

	/** `status` is optional, so a decided match reads as finished without it. */
	const isFinished = (m: Match) => (m.status ? m.status === 'finished' : m.winner != null);

	function matchLabel(roundName: string, m: Match, t: Translate) {
		const finished = isFinished(m);
		const sides = t(finished ? 'matchResult' : 'matchVersus', {
			round: roundName,
			home: sideLabel(m.home, t),
			away: sideLabel(m.away, t)
		});
		// Same pair the card's header row shows, so a time-only match isn't announced
		// without its kick-off.
		const schedule = finished ? [] : [m.date, m.time].filter(Boolean);
		const when = schedule.length ? `, ${schedule.join(', ')}` : '';
		const winnerName = m.winner ? m[m.winner].team?.name : undefined;
		const outcome = winnerName ? `, ${t('winner', { team: winnerName })}` : '';
		return `${sides}${when}${outcome}`;
	}

	// ── Sample data ──────────────────────────────────────────────────────────────
	// A full World Cup knockout stage, here to demo the shape. Swap it for your own
	// tournament. Rounds run widest first and each holds half as many matches as the
	// one before it (16 → 8 → 4 → 2 → 1); `matches[k]` of a round is fed by matches
	// `2k` and `2k + 1` of the round before it, which is what pairs the connectors.

	export const TEAMS: Record<string, Team> = {
		southAfrica: { name: 'South Africa', code: 'za' },
		canada: { name: 'Canada', code: 'ca' },
		netherlands: { name: 'Netherlands', code: 'nl' },
		morocco: { name: 'Morocco', code: 'ma' },
		germany: { name: 'Germany', code: 'de' },
		paraguay: { name: 'Paraguay', code: 'py' },
		france: { name: 'France', code: 'fr' },
		sweden: { name: 'Sweden', code: 'se' },
		belgium: { name: 'Belgium', code: 'be' },
		senegal: { name: 'Senegal', code: 'sn' },
		usa: { name: 'USA', code: 'us' },
		bosnia: { name: 'Bosnia and Herzegovina', code: 'ba' },
		spain: { name: 'Spain', code: 'es' },
		austria: { name: 'Austria', code: 'at' },
		portugal: { name: 'Portugal', code: 'pt' },
		croatia: { name: 'Croatia', code: 'hr' },
		brazil: { name: 'Brazil', code: 'br' },
		japan: { name: 'Japan', code: 'jp' },
		ivoryCoast: { name: "Côte d'Ivoire", code: 'ci' },
		norway: { name: 'Norway', code: 'no' },
		mexico: { name: 'Mexico', code: 'mx' },
		ecuador: { name: 'Ecuador', code: 'ec' },
		england: { name: 'England', code: 'gb-eng' },
		drCongo: { name: 'DR Congo', code: 'cd' },
		switzerland: { name: 'Switzerland', code: 'ch' },
		algeria: { name: 'Algeria', code: 'dz' },
		colombia: { name: 'Colombia', code: 'co' },
		ghana: { name: 'Ghana', code: 'gh' },
		australia: { name: 'Australia', code: 'au' },
		egypt: { name: 'Egypt', code: 'eg' },
		argentina: { name: 'Argentina', code: 'ar' },
		caboVerde: { name: 'Cabo Verde', code: 'cv' }
	};

	export const ROUNDS: Round[] = [
		{
			name: 'Round of 32',
			matches: [
				{
					id: 'r32-1',
					date: 'Mon, 29 Jun',
					status: 'finished',
					home: { team: TEAMS.southAfrica, score: 0 },
					away: { team: TEAMS.canada, score: 1 },
					winner: 'away'
				},
				{
					id: 'r32-2',
					date: 'Tue, 30 Jun',
					status: 'finished',
					home: { team: TEAMS.netherlands, score: 1, penalties: 2 },
					away: { team: TEAMS.morocco, score: 1, penalties: 3 },
					winner: 'away'
				},
				{
					id: 'r32-3',
					date: 'Tue, 30 Jun',
					status: 'finished',
					home: { team: TEAMS.germany, score: 1, penalties: 3 },
					away: { team: TEAMS.paraguay, score: 1, penalties: 4 },
					winner: 'away'
				},
				{
					id: 'r32-4',
					date: 'Wed, 1 Jul',
					status: 'finished',
					home: { team: TEAMS.france, score: 3 },
					away: { team: TEAMS.sweden, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-5',
					date: 'Thu, 2 Jul',
					status: 'finished',
					home: { team: TEAMS.belgium, score: 3 },
					away: { team: TEAMS.senegal, score: 2 },
					winner: 'home'
				},
				{
					id: 'r32-6',
					date: 'Thu, 2 Jul',
					status: 'finished',
					home: { team: TEAMS.usa, score: 2 },
					away: { team: TEAMS.bosnia, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-7',
					date: 'Fri, 3 Jul',
					status: 'finished',
					home: { team: TEAMS.spain, score: 3 },
					away: { team: TEAMS.austria, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-8',
					date: 'Fri, 3 Jul',
					status: 'finished',
					home: { team: TEAMS.portugal, score: 2 },
					away: { team: TEAMS.croatia, score: 1 },
					winner: 'home'
				},
				{
					id: 'r32-9',
					date: 'Mon, 29 Jun',
					status: 'finished',
					home: { team: TEAMS.brazil, score: 2 },
					away: { team: TEAMS.japan, score: 1 },
					winner: 'home'
				},
				{
					id: 'r32-10',
					date: 'Tue, 30 Jun',
					status: 'finished',
					home: { team: TEAMS.ivoryCoast, score: 1 },
					away: { team: TEAMS.norway, score: 2 },
					winner: 'away'
				},
				{
					id: 'r32-11',
					date: 'Wed, 1 Jul',
					status: 'finished',
					home: { team: TEAMS.mexico, score: 2 },
					away: { team: TEAMS.ecuador, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-12',
					date: 'Wed, 1 Jul',
					status: 'finished',
					home: { team: TEAMS.england, score: 2 },
					away: { team: TEAMS.drCongo, score: 1 },
					winner: 'home'
				},
				{
					id: 'r32-13',
					date: 'Fri, 3 Jul',
					status: 'finished',
					home: { team: TEAMS.switzerland, score: 2 },
					away: { team: TEAMS.algeria, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-14',
					date: 'Sat, 4 Jul',
					status: 'finished',
					home: { team: TEAMS.colombia, score: 1 },
					away: { team: TEAMS.ghana, score: 0 },
					winner: 'home'
				},
				{
					id: 'r32-15',
					date: 'Fri, 3 Jul',
					status: 'finished',
					home: { team: TEAMS.australia, score: 1, penalties: 2 },
					away: { team: TEAMS.egypt, score: 1, penalties: 4 },
					winner: 'away'
				},
				{
					id: 'r32-16',
					date: 'Sat, 4 Jul',
					status: 'finished',
					home: { team: TEAMS.argentina, score: 3 },
					away: { team: TEAMS.caboVerde, score: 2 },
					winner: 'home'
				}
			]
		},
		{
			name: 'Round of 16',
			matches: [
				{
					id: 'r16-1',
					date: 'Sat, 4 Jul',
					status: 'finished',
					home: { team: TEAMS.canada, score: 0 },
					away: { team: TEAMS.morocco, score: 3 },
					winner: 'away'
				},
				{
					id: 'r16-2',
					date: 'Sun, 5 Jul',
					status: 'finished',
					home: { team: TEAMS.paraguay, score: 0 },
					away: { team: TEAMS.france, score: 1 },
					winner: 'away'
				},
				{
					id: 'r16-3',
					date: 'Mon, 6 Jul',
					status: 'finished',
					home: { team: TEAMS.usa, score: 1 },
					away: { team: TEAMS.belgium, score: 4 },
					winner: 'away'
				},
				{
					id: 'r16-4',
					date: 'Mon, 6 Jul',
					status: 'finished',
					home: { team: TEAMS.portugal, score: 0 },
					away: { team: TEAMS.spain, score: 1 },
					winner: 'away'
				},
				{
					id: 'r16-5',
					date: 'Mon, 6 Jul',
					status: 'finished',
					home: { team: TEAMS.brazil, score: 1 },
					away: { team: TEAMS.norway, score: 2 },
					winner: 'away'
				},
				{
					id: 'r16-6',
					date: 'Mon, 6 Jul',
					status: 'finished',
					home: { team: TEAMS.mexico, score: 2 },
					away: { team: TEAMS.england, score: 3 },
					winner: 'away'
				},
				{
					id: 'r16-7',
					date: 'Tue, 7 Jul',
					status: 'finished',
					home: { team: TEAMS.switzerland, score: 0, penalties: 4 },
					away: { team: TEAMS.colombia, score: 0, penalties: 3 },
					winner: 'home'
				},
				{
					id: 'r16-8',
					date: 'Tue, 7 Jul',
					status: 'finished',
					home: { team: TEAMS.argentina, score: 3 },
					away: { team: TEAMS.egypt, score: 2 },
					winner: 'home'
				}
			]
		},
		{
			name: 'Quarter-finals',
			matches: [
				{
					id: 'qf-1',
					date: 'Fri, 10 Jul',
					time: '4:00 am',
					status: 'finished',
					home: { team: TEAMS.france, score: 2 },
					away: { team: TEAMS.morocco, score: 0 },
					winner: 'home'
				},
				{
					id: 'qf-2',
					date: 'Sat, 11 Jul',
					time: '3:00 am',
					status: 'finished',
					home: { team: TEAMS.spain, score: 2 },
					away: { team: TEAMS.belgium, score: 1 },
					winner: 'home'
				},
				{
					id: 'qf-3',
					date: 'Today',
					status: 'finished',
					home: { team: TEAMS.norway, score: 1 },
					away: { team: TEAMS.england, score: 2 },
					winner: 'away'
				},
				{
					id: 'qf-4',
					date: 'Today',
					status: 'finished',
					home: { team: TEAMS.argentina, score: 3 },
					away: { team: TEAMS.switzerland, score: 1 },
					winner: 'home'
				}
			]
		},
		{
			name: 'Semi-finals',
			matches: [
				{
					id: 'sf-1',
					date: 'Wed, 15 Jul',
					time: '4:00 am',
					status: 'upcoming',
					home: { team: TEAMS.france, score: null },
					away: { team: TEAMS.spain, score: null }
				},
				{
					id: 'sf-2',
					date: 'Thu, 16 Jul',
					time: '3:00 am',
					status: 'upcoming',
					home: { team: TEAMS.england, score: null },
					away: { team: TEAMS.argentina, score: null }
				}
			]
		},
		{
			name: 'Final',
			matches: [
				{
					id: 'f-1',
					date: 'Mon, 20 Jul',
					time: '3:00 am',
					status: 'upcoming',
					home: { team: null, score: null },
					away: { team: null, score: null }
				}
			]
		}
	];

	// Both slots stay TBD until the semi-finals resolve, same as the final.
	export const THIRD_PLACE: Match = {
		id: 'tp-1',
		date: 'Sun, 19 Jul',
		time: '3:00 am',
		status: 'upcoming',
		home: { team: null, score: null },
		away: { team: null, score: null }
	};
</script>

<script lang="ts">
	import { ChevronLeft, ChevronRight, Shield } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	let {
		rounds,
		initialRound = 1,
		thirdPlace,
		thirdPlaceLabel: thirdPlaceProp,
		labels,
		class: className
	}: KnockoutBracketProps = $props();

	const t = useMessages('knockoutBracket', knockoutBracketMessages, () => labels);
	const loc = useLocale();
	const thirdPlaceLabel = $derived(thirdPlaceProp ?? t('thirdPlace'));
	const reduce = useReducedMotion();
	const visibleCols = $derived(Math.min(VISIBLE_COLS, rounds.length));
	// The last page shows the final two rounds (semi-finals + final), not a full
	// window - so paging continues past the QF/SF/Final view down to SF + Final.
	const maxPage = $derived(Math.max(0, rounds.length - Math.min(2, rounds.length)));
	let rawPage = $state(untrack(() => initialRound));
	// Clamped in render: `rounds` can shrink after mount.
	const page = $derived(clamp(rawPage, 0, maxPage));

	// Firmer than SPRING_LAYOUT so the many cards, connectors and stage height
	// glide as one piece; damping just over critical settles with no bounce.
	// React's REFLOW spring (260/32/0.9), mass folded for `svelte/motion`.
	// Opacity cross-fades a touch ahead of the position spring (0.28s ease-out).
	const REFLOW_OPTS = { stiffness: 260 / 0.9, damping: 32 / 0.9 };

	const pageStatus = $derived.by(() => {
		const names = rounds.slice(page, page + visibleCols).map((round) => round.name);
		return t('showing', {
			rounds: new Intl.ListFormat(loc.locale ?? 'en').format(names)
		});
	});

	// Layout is computed, not scrolled. The leftmost visible round (`page`) is the
	// base and stacks at a fixed rhythm; every later match centers on its feeders,
	// and behind rounds spread out. Cards and connectors derive from one pass.
	const layout = $derived.by(() => {
		const centers: number[][] = new Array(rounds.length);
		const base = rounds[page];
		if (!base) return { cy: centers, containerHeight: 0, connectors: [] as Connector[] };
		centers[page] = base.matches.map((_, i) => PAD_Y + i * ROW + CARD_H / 2);
		for (let r = page + 1; r < rounds.length; r++) {
			const feeders = centers[r - 1] ?? [];
			const row: number[] = [];
			for (let k = 0; k < rounds[r].matches.length; k++) {
				const top = feeders[2 * k];
				if (top == null) {
					// A round with more matches than its feeders allow stacks a full
					// row under the last card placed in this round.
					const prev = row[k - 1];
					row[k] = prev == null ? PAD_Y + CARD_H / 2 : prev + ROW;
				} else {
					row[k] = (top + (feeders[2 * k + 1] ?? top)) / 2;
				}
			}
			centers[r] = row;
		}
		// Behind rounds keep their natural spread (spacing halves each step out,
		// each match straddling its parent) instead of collapsing.
		for (let r = page - 1; r >= 0; r--) {
			const half = ROW / 2 ** (page - r + 1);
			const parentRow = centers[r + 1] ?? [];
			centers[r] = rounds[r].matches.map((_, i) => {
				const parent = parentRow[Math.floor(i / 2)] ?? PAD_Y;
				return parent + (i % 2 === 0 ? -half : half);
			});
		}

		const list: Connector[] = [];
		for (let r = 1; r < rounds.length; r++) {
			const feederRight = colX(r - 1, page) + CARD_W;
			const visible =
				isInWindow(r, page, visibleCols) && isInWindow(r - 1, page, visibleCols);
			const feederCenters = centers[r - 1] ?? [];
			const childCenters = centers[r] ?? [];
			rounds[r].matches.forEach((_, k) => {
				const yTop = feederCenters[2 * k] ?? childCenters[k] ?? PAD_Y;
				const yBot = feederCenters[2 * k + 1] ?? yTop;
				list.push({
					key: `${r}-${k}`,
					x: feederRight,
					y: yTop,
					height: Math.max(0, yBot - yTop),
					visible
				});
			});
		}

		// Measured, not derived from the base count: a fallback-stacked round can
		// run past the base column, and the stage clips its overflow.
		const lowest = Math.max(
			PAD_Y + CARD_H / 2,
			...centers.slice(page, page + visibleCols).flat()
		);
		return {
			cy: centers,
			containerHeight: lowest + CARD_H / 2 + PAD_Y,
			connectors: list
		};
	});

	const containerWidth = $derived(
		visibleCols * CARD_W + (visibleCols - 1) * GAP_X + 2 * PAD_X
	);

	// Per-card, per-header and per-connector motion, created at their first pose.
	type CardMotion = { x: Spring<number>; y: Spring<number>; opacity: Tween<number> };
	const cardMotions = new Map<string, CardMotion>();
	function cardMotion(key: string, x: number, y: number, opacity: number): CardMotion {
		let motion = cardMotions.get(key);
		if (!motion) {
			motion = {
				x: new Spring(x, REFLOW_OPTS),
				y: new Spring(y, REFLOW_OPTS),
				opacity: new Tween(opacity, { duration: 280, easing: easeOut })
			};
			cardMotions.set(key, motion);
		}
		return motion;
	}

	type HeaderMotion = { x: Spring<number>; opacity: Tween<number> };
	const headerMotions = new Map<number, HeaderMotion>();
	function headerMotion(r: number, x: number, opacity: number): HeaderMotion {
		let motion = headerMotions.get(r);
		if (!motion) {
			motion = {
				x: new Spring(x, REFLOW_OPTS),
				opacity: new Tween(opacity, { duration: 280, easing: easeOut })
			};
			headerMotions.set(r, motion);
		}
		return motion;
	}

	type ConnectorMotion = {
		x: Spring<number>;
		y: Spring<number>;
		height: Spring<number>;
		opacity: Tween<number>;
	};
	const connectorMotions = new Map<string, ConnectorMotion>();
	function connectorMotion(
		key: string,
		x: number,
		y: number,
		height: number,
		opacity: number
	): ConnectorMotion {
		let motion = connectorMotions.get(key);
		if (!motion) {
			motion = {
				x: new Spring(x, REFLOW_OPTS),
				y: new Spring(y, REFLOW_OPTS),
				height: new Spring(height, REFLOW_OPTS),
				opacity: new Tween(opacity, { duration: 280, easing: easeOut })
			};
			connectorMotions.set(key, motion);
		}
		return motion;
	}

	let heightSpring: Spring<number> | null = null;
	function stageHeight(): Spring<number> {
		if (!heightSpring) {
			heightSpring = new Spring(untrack(() => layout.containerHeight), REFLOW_OPTS);
		}
		return heightSpring;
	}

	$effect(() => {
		const isReduce = reduce.current;
		const currentPage = page;
		const currentLayout = layout;
		const currentVisibleCols = visibleCols;
		const opacityDuration = isReduce ? 0 : 280;
		rounds.forEach((round, r) => {
			const roundVisible = isInWindow(r, currentPage, currentVisibleCols);
			const header = headerMotion(
				r,
				colX(r, currentPage),
				roundVisible ? 1 : 0
			);
			if (isReduce) {
				void header.x.set(colX(r, currentPage), { instant: true });
			} else {
				header.x.target = colX(r, currentPage);
			}
			header.opacity.set(roundVisible ? 1 : 0, {
				duration: opacityDuration,
				easing: easeOut
			});
			round.matches.forEach((match, k) => {
				const key = `${r}-${match.id}`;
				const targetX = colX(r, currentPage);
				const targetY = (currentLayout.cy[r]?.[k] ?? PAD_Y + CARD_H / 2) - CARD_H / 2;
				const motion = cardMotion(key, targetX, targetY, roundVisible ? 1 : 0);
				if (isReduce) {
					void motion.x.set(targetX, { instant: true });
					void motion.y.set(targetY, { instant: true });
				} else {
					motion.x.target = targetX;
					motion.y.target = targetY;
				}
				motion.opacity.set(roundVisible ? 1 : 0, {
					duration: opacityDuration,
					easing: easeOut
				});
			});
		});
		for (const connector of currentLayout.connectors) {
			const motion = connectorMotion(
				connector.key,
				connector.x,
				connector.y,
				connector.height,
				connector.visible ? 1 : 0
			);
			// An invisible connector jumps straight to its geometry instead of
			// gliding across the stage; only its fade animates.
			if (isReduce || !connector.visible) {
				void motion.x.set(connector.x, { instant: true });
				void motion.y.set(connector.y, { instant: true });
				void motion.height.set(connector.height, { instant: true });
			} else {
				motion.x.target = connector.x;
				motion.y.target = connector.y;
				motion.height.target = connector.height;
			}
			motion.opacity.set(connector.visible ? 1 : 0, {
				duration: opacityDuration,
				easing: easeOut
			});
		}
		const hs = stageHeight();
		if (isReduce) {
			void hs.set(currentLayout.containerHeight, { instant: true });
		} else {
			hs.target = currentLayout.containerHeight;
		}
	});

	// The failed crest URL, not a boolean: a corrected logo should be tried again.
	let failedCrestSrcs = $state(new Set<string>());
	function crestFailed(src: string) {
		if (failedCrestSrcs.has(src)) return;
		failedCrestSrcs = new Set(failedCrestSrcs).add(src);
	}

	function pageBy(delta: number) {
		rawPage = clamp(clamp(rawPage, 0, maxPage) + delta, 0, maxPage);
	}
</script>

{#snippet teamCrest(team: Team | null)}
	{@const resolved = team ? crestSrc(team) : null}
	{@const src = resolved && !failedCrestSrcs.has(resolved) ? resolved : null}
	<span class="flex h-5 w-7 shrink-0 items-center justify-center">
		{#if src}
			<!-- Flags come from flagcdn.com, logos from wherever you host them. -->
			<img
				{src}
				alt=""
				loading="lazy"
				draggable={false}
				onerror={() => crestFailed(src)}
				class={cn(
					'shrink-0 rounded-[4px] border border-border/40',
					// Flags are 4:3 and fill the slot; a logo keeps its own shape inside it.
					team?.logo ? 'h-5 w-5 border-transparent object-contain' : 'h-5 w-7 object-cover'
				)}
			/>
		{:else if team}
			<span
				class="grid size-5 place-items-center rounded-full bg-foreground/10 text-[11px] leading-none font-medium text-foreground"
			>
				{initials(team.name)}
			</span>
		{:else}
			<Shield class="size-5 fill-current text-muted-foreground/50" />
		{/if}
	</span>
{/snippet}

{#snippet winnerMarker()}
	<svg viewBox="0 0 6 8" aria-hidden="true" class="h-2 w-1.5 shrink-0 fill-foreground">
		<path d="M6 0 0 4 6 8Z" />
	</svg>
{/snippet}

{#snippet teamRow(side: MatchSide, isWinner: boolean, decided: boolean)}
	{@const dim = decided && !isWinner}
	<div class="flex items-center gap-3">
		{@render teamCrest(side.team)}
		<span
			class={cn('min-w-0 flex-1 truncate text-base font-medium', dim && 'text-muted-foreground')}
		>
			{side.team?.name ?? t('tbd')}
		</span>
		{#if side.score != null}
			<span
				class={cn(
					'shrink-0 text-base font-medium tabular-nums',
					dim && 'text-muted-foreground'
				)}
			>
				{side.penalties != null ? `${side.score} (${side.penalties})` : side.score}
			</span>
		{/if}
		<!-- Fixed 6px marker slot keeps every score right-aligned. -->
		<span class="flex w-1.5 shrink-0 items-center">
			{#if isWinner}{@render winnerMarker()}{/if}
		</span>
	</div>
{/snippet}

{#snippet matchCard(match: Match)}
	{@const finished = isFinished(match)}
	{@const decided = finished && match.winner != null}
	{@const shootout = match.home.penalties != null || match.away.penalties != null}
	{@const badge =
		match.badge ?? (finished ? t(shootout ? 'fullTimePenalties' : 'fullTime') : null)}
	<div style="width: {CARD_W}px; height: {CARD_H}px;" class="rounded-2xl border border-border bg-card p-4">
		<div class="mb-3 flex h-5 items-center justify-between gap-2">
			<span class="min-w-0 flex-1 truncate text-sm leading-5 text-muted-foreground">
				{[match.date, match.time].filter(Boolean).join(', ')}
			</span>
			{#if badge}
				<span
					class="shrink-0 rounded-full bg-background px-2.5 text-xs leading-5 font-medium text-muted-foreground"
				>
					{badge}
				</span>
			{/if}
		</div>
		<div class="space-y-2.5">
			{@render teamRow(match.home, decided && match.winner === 'home', decided)}
			{@render teamRow(match.away, decided && match.winner === 'away', decided)}
		</div>
	</div>
{/snippet}

{#snippet prevRoundTip()}{t('previousRound')}{/snippet}
{#snippet nextRoundTip()}{t('nextRound')}{/snippet}

{#if rounds.length > 0}
	<div class={cn('w-full max-w-full overflow-x-auto overscroll-x-contain', className)}>
		<section
			aria-label={t('label')}
			class="relative mx-auto"
			style="width: {containerWidth}px;"
		>
			<div class="sr-only" aria-live="polite">
				{pageStatus}
			</div>

			<div class="relative" style="height: {HEADER_H}px;">
				<div class="absolute inset-0 overflow-hidden">
					{#each rounds as round, r (round.name)}
						{@const motion = headerMotion(
							r,
							colX(r, page),
							isInWindow(r, page, visibleCols) ? 1 : 0
						)}
						<div
							aria-hidden={isInWindow(r, page, visibleCols) ? undefined : true}
							class="absolute top-0 left-0 flex h-full items-center justify-center text-sm font-medium text-foreground"
							style="width: {CARD_W}px; transform: translateX({motion.x.current}px); opacity: {motion.opacity.current};"
						>
							{round.name}
						</div>
					{/each}
				</div>
				{#if page > 0}
					<Tooltip content={prevRoundTip} side="right">
						<button
							type="button"
							onclick={() => pageBy(-1)}
							aria-label={t('previousRound')}
							style="left: {PAD_X}px;"
							class="group absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full outline-none"
						>
							<span
								class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors group-hover:bg-foreground/10 group-hover:text-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring"
							>
								<ChevronLeft class="size-5" />
							</span>
						</button>
					</Tooltip>
				{/if}
				{#if page < maxPage}
					<Tooltip content={nextRoundTip} side="left">
						<button
							type="button"
							onclick={() => pageBy(1)}
							aria-label={t('nextRound')}
							style="right: {PAD_X}px;"
							class="group absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full outline-none"
						>
							<span
								class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors group-hover:bg-foreground/10 group-hover:text-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring"
							>
								<ChevronRight class="size-5" />
							</span>
						</button>
					</Tooltip>
				{/if}
			</div>

			<!-- Stage height springs with the cards so the bracket collapses as one piece. -->
			<div
				class="relative overflow-hidden"
				style="width: {containerWidth}px; height: {stageHeight().current}px;"
			>
				{#each layout.connectors as connector (connector.key)}
					{@const motion = connectorMotion(
						connector.key,
						connector.x,
						connector.y,
						connector.height,
						connector.visible ? 1 : 0
					)}
					<div
						aria-hidden="true"
						class="pointer-events-none absolute top-0 left-0 rounded-r-xl border-y border-r border-border"
						style="width: {CONNECTOR_POCKET}px; height: {motion.height.current}px; transform: translate({motion.x.current}px, {motion.y.current}px); opacity: {motion.opacity.current}; will-change: transform;"
					>
						<span
							class="absolute top-1/2 left-full h-px bg-border"
							style="width: {CONNECTOR_STEM}px;"
						></span>
					</div>
				{/each}

				{#each rounds as round, r (round.name)}
					{@const roundVisible = isInWindow(r, page, visibleCols)}
					<ul
						aria-label={round.name}
						aria-hidden={roundVisible ? undefined : true}
						class="m-0 list-none p-0"
					>
						{#each round.matches as match, k (match.id)}
							{@const targetX = colX(r, page)}
							{@const targetY = (layout.cy[r]?.[k] ?? PAD_Y + CARD_H / 2) - CARD_H / 2}
							{@const motion = cardMotion(
								`${r}-${match.id}`,
								targetX,
								targetY,
								roundVisible ? 1 : 0
							)}
							<li
								aria-label={matchLabel(round.name, match, t)}
								class="absolute top-0 left-0"
								style="transform: translate({motion.x.current}px, {motion.y.current}px); opacity: {motion.opacity.current}; will-change: transform;"
							>
								{@render matchCard(match)}
							</li>
						{/each}
					</ul>
				{/each}
			</div>

			{#if thirdPlace}
				<div class="mt-8 border-t border-border pt-6" style="padding-left: {PAD_X}px;">
					<ul aria-label={thirdPlaceLabel} class="m-0 list-none p-0">
						<li aria-label={matchLabel(thirdPlaceLabel, thirdPlace, t)}>
							<p class="mb-2 text-sm leading-5 text-muted-foreground/70">
								{thirdPlaceLabel}
							</p>
							{@render matchCard(thirdPlace)}
						</li>
					</ul>
				</div>
			{/if}
		</section>
	</div>
{/if}
