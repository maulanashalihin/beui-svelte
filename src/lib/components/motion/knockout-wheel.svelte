<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const knockoutWheelMessages = {
		label: 'Tournament wheel',
		labelWithChampion: 'Tournament wheel, won by {team}',
		tbd: 'TBD',
		versus: '{home} v {away}',
		result: '{teams} · {home}–{away}',
		resultPenalties: '{teams} · {home}–{away} ({homePenalties}–{awayPenalties} pens)',
		caption: '{round} · {match}'
	};

	export type KnockoutWheelMessages = typeof knockoutWheelMessages;

	type Translate = (
		key: keyof KnockoutWheelMessages,
		values?: Record<string, string | number>
	) => string;

	export type Team = {
		/** Team name shown on the node. */
		name: string;
		/**
		 * Any square image URL - club crest, org mark, player photo. Wins over `code`.
		 * Drawn as-is on the node's card-colored disc, so a transparent-background
		 * mark inked for one theme disappears in the other: ship artwork that reads on
		 * both, or pick the URL yourself from your theme state.
		 */
		logo?: string;
		/** ISO 3166-1 alpha-2 code, loaded from flagcdn.com (England is gb-eng). Used when `logo` is absent. */
		code?: string;
	};

	export type MatchSide = {
		/** The side's team, or null for a slot not yet decided. */
		team: Team | null;
		/** Goals or points for the side, or null before the match is played. */
		score: number | null;
		/** Present on both sides to render shootout scores - 1 (3). */
		penalties?: number | null;
	};

	/** Structurally compatible with the knockout bracket's Match, minus the fields
	 * the wheel never draws (date, time, status). */
	export type Match = {
		/** Unique key for the match's node on the wheel. */
		id: string;
		/** First side: its team and score. Feeds from match `2k` of the round before. */
		home: MatchSide;
		/** Second side: its team and score. Feeds from match `2k + 1` of the round before. */
		away: MatchSide;
		/** Side that went through; its team fills the next ring. Unset while undecided. */
		winner?: 'home' | 'away';
	};

	export type Round = {
		/** Read out with the match in tooltips and the screen-reader list. */
		name: string;
		/** The round's matches, in draw order; half as many as the round before. */
		matches: Match[];
	};

	export interface KnockoutWheelProps {
		/**
		 * The whole draw, ordered widest round first - the same array the knockout
		 * bracket takes. Any single-elimination tournament fits: each round holds half
		 * the matches of the one before it (16 → 8 → 4 → 2 → 1) and `rounds[r].matches[k]`
		 * is fed by matches `2k` and `2k + 1` of the round before it. Two rounds are
		 * enough; the wheel grows a ring per round and sizes itself to the rim.
		 */
		rounds: Round[];
		/**
		 * Index of the outermost round to draw. Earlier rounds are dropped and the
		 * kept round's own teams become the rim, so `1` on a 32-team draw opens at the
		 * Round of 16. Defaults to 0 (the whole tree); clamped to the valid range.
		 */
		initialRound?: number;
		/** Classes merged onto the root scroll container. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<KnockoutWheelMessages>;
	}

	const SIZE = 760;
	const CENTER = SIZE / 2;
	// Solid trophy glyph drawn in a 24-unit box.
	const TROPHY_SIZE = 24;
	const TROPHY_PATH =
		'M5 1h12v3h3a2 2 0 0 1 2 2c0 3.3-2.2 5.6-5.2 6A6 6 0 0 1 12 15a6 6 0 0 1-4.8-2.9C4.2 11.6 2 9.3 2 6a2 2 0 0 1 2-2h1V1Zm0 5H4c0 1.9 1.1 3.2 2.6 3.7A12 12 0 0 1 5 6Zm14 0h-1a12 12 0 0 1-1.6 3.7C17.9 9.2 19 7.9 19 6ZM9 16.5h6V19h2.5v2h-11v-2H9v-2.5Z';
	// Clears the hub's top edge. The hub's two feeders sit on the horizontal, so
	// the space directly above it is always free.
	const TROPHY_GAP = 6;
	// Outermost ring. The remaining 62px of the box absorbs the largest node plus
	// its ring stroke, so nothing clips at the viewBox edge.
	const OUTER_R = 318;
	const HUB_R = 34;
	// Nodes grow outward so the crowded outer ring still reads at small sizes.
	const NODE_MIN = 14.2;
	const NODE_STEP = 2.2;
	// Initials floor, in viewBox units. The stage never goes below 32rem against a
	// 760-unit box (scale ~0.674), so 15 units is ~10px on screen - under that, two
	// letters are a smudge. `node.r * 0.8` alone puts the inner ring at 7.6px.
	const INITIALS_MIN = 15;
	// Siblings pull slightly toward their parent, opening a lane between subtrees.
	const SIBLING_GAP = 0.9;
	// Puts the hub's two feeders on the horizontal, where there's room for them.
	const HUB_ANGLE = 90;

	// Math.sin/cos are implementation-defined down in the last digits, so the SSR
	// engine and the browser disagree on every coordinate. Quantizing well below
	// sub-pixel makes both agree exactly.
	const quantize = (n: number) => Math.round(n * 1e3) / 1e3;

	const polar = (radius: number, deg: number) => {
		const rad = (deg * Math.PI) / 180;
		return {
			x: quantize(CENTER + radius * Math.cos(rad)),
			y: quantize(CENTER + radius * Math.sin(rad))
		};
	};

	const point = (radius: number, deg: number) => {
		const { x, y } = polar(radius, deg);
		return `${x.toFixed(2)} ${y.toFixed(2)}`;
	};

	// Fixed precision so the server and client render byte-identical style strings.
	const pct = (value: number) => `${((value / SIZE) * 100).toFixed(4)}%`;

	type WheelNode = {
		id: string;
		parentId: string | null;
		depth: number;
		/** Position around the wheel, in degrees. Orders arrow-key navigation. */
		angle: number;
		x: number;
		y: number;
		r: number;
		team: Team | null;
		label: string;
		/** Round the node's match belongs to; null on the rim, which holds teams. */
		round: string | null;
	};

	type WheelLink = {
		id: string;
		d: string;
		depth: number;
	};

	// Names and round labels are single ideas, so they wrap as a unit.
	const keepTogether = (text: string) => text.replace(/ /g, ' ');

	const teamName = (side: MatchSide, t: Translate) =>
		keepTogether(side.team?.name ?? t('tbd'));

	/** A `logo` is used as given; a country `code` loads a flag from flagcdn.com. */
	const crestSrc = (team: Team) =>
		team.logo ?? (team.code ? `https://flagcdn.com/w80/${team.code}.png` : null);

	/** Two-letter stand-in when a team has no artwork - "Real Madrid" → RM. */
	const initials = (name: string) =>
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => [...word][0])
			.join('')
			.toUpperCase();

	/** Teams · score, in the order they were played. */
	function matchLabel(match: Match, t: Translate) {
		const teams = t('versus', {
			home: teamName(match.home, t),
			away: teamName(match.away, t)
		});
		if (match.home.score == null || match.away.score == null) return teams;
		const score = { teams, home: match.home.score, away: match.away.score };
		return match.home.penalties != null && match.away.penalties != null
			? t('resultPenalties', {
					...score,
					homePenalties: match.home.penalties,
					awayPenalties: match.away.penalties
				})
			: t('result', score);
	}

	/** Walks the match tree from the final outward, laying every node on a ring and
	 * splitting each parent's wedge between its two feeders. */
	function buildWheel(rounds: Round[], t: Translate) {
		const nodes: WheelNode[] = [];
		const links: WheelLink[] = [];
		const layers = rounds.length;
		const ringR = (depth: number) => (depth / layers) * OUTER_R;
		const nodeR = (depth: number) => NODE_MIN + (depth - 1) * NODE_STEP;

		// An empty or malformed catalog renders nothing rather than throwing.
		const final = rounds[layers - 1]?.matches[0];
		if (!final) return { nodes, links, champion: null as Team | null };

		const champion = final.winner ? final[final.winner].team : null;
		nodes.push({
			id: final.id,
			parentId: null,
			depth: 0,
			angle: HUB_ANGLE,
			x: CENTER,
			y: CENTER,
			r: HUB_R,
			team: champion,
			label: matchLabel(final, t),
			round: rounds[layers - 1].name
		});

		const walk = (
			match: Match,
			roundIndex: number,
			index: number,
			parent: WheelNode,
			angle: number,
			wedge: number
		) => {
			const depth = parent.depth + 1;
			const radius = ringR(depth);
			const r = nodeR(depth);
			// The hub's two feeders sit opposite each other, so they get plain radial
			// lines; an arc between them would be a half circle.
			const offset = (wedge / 4) * (parent.depth === 0 ? 1 : SIBLING_GAP);
			const angles = [angle - offset, angle + offset];
			const sides = ['home', 'away'] as const;

			const children = angles.map((childAngle, side) => {
				const { x, y } = polar(radius, childAngle);
				const feeder =
					roundIndex > 0
						? rounds[roundIndex - 1].matches[2 * index + side]
						: undefined;
				const node: WheelNode = feeder
					? {
							id: feeder.id,
							parentId: parent.id,
							depth,
							angle: childAngle,
							x,
							y,
							r,
							team: feeder.winner ? feeder[feeder.winner].team : null,
							label: matchLabel(feeder, t),
							round: rounds[roundIndex - 1].name
						}
					: {
							id: `${match.id}-${sides[side]}`,
							parentId: parent.id,
							depth,
							angle: childAngle,
							x,
							y,
							r,
							team: match[sides[side]].team,
							label: match[sides[side]].team?.name ?? t('tbd'),
							round: null
						};
				nodes.push(node);
				return { node, angle: childAngle, feeder };
			});

			if (parent.depth === 0) {
				for (const child of children) {
					links.push({
						id: `${parent.id}-${child.node.id}`,
						d: `M ${point(radius, child.angle)} L ${CENTER} ${CENTER}`,
						depth
					});
				}
			} else {
				const midR = (ringR(parent.depth) + radius) / 2;
				links.push({
					id: `${parent.id}-arc`,
					d: `M ${point(radius, angles[0])} L ${point(midR, angles[0])} A ${midR} ${midR} 0 0 1 ${point(midR, angles[1])} L ${point(radius, angles[1])}`,
					depth
				});
				links.push({
					id: `${parent.id}-stem`,
					d: `M ${point(midR, angle)} L ${point(ringR(parent.depth), angle)}`,
					depth
				});
			}

			for (const [side, child] of children.entries()) {
				if (child.feeder) {
					walk(child.feeder, roundIndex - 1, 2 * index + side, child.node, child.angle, wedge / 2);
				}
			}
		};

		walk(final, layers - 1, 0, nodes[0], HUB_ANGLE, 360);
		return { nodes, links, champion };
	}

	/** Match ids from the hub down to the champion's first-round win. */
	function championPath(rounds: Round[]) {
		const path = new Set<string>();
		let index = 0;
		for (let r = rounds.length - 1; r >= 0; r--) {
			const match = rounds[r].matches[index];
			if (!match?.winner) return path;
			path.add(match.id);
			if (r === 0) path.add(`${match.id}-${match.winner}`);
			index = 2 * index + (match.winner === 'home' ? 0 : 1);
		}
		return path;
	}

	function tappedInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.94 + 0.06 * t});`
		};
	}

	// ── Sample data ──────────────────────────────────────────────────────────────
	// A finished 32-team cup, here to demo the shape. Rounds run widest first and
	// each holds half as many matches as the one before it (16 → 8 → 4 → 2 → 1);
	// `matches[k]` of a round is fed by matches `2k` and `2k + 1` before it.

	export const TEAMS: Record<string, Team> = {
		spain: { name: 'Spain', code: 'es' },
		japan: { name: 'Japan', code: 'jp' },
		netherlands: { name: 'Netherlands', code: 'nl' },
		portugal: { name: 'Portugal', code: 'pt' },
		england: { name: 'England', code: 'gb-eng' },
		uruguay: { name: 'Uruguay', code: 'uy' },
		croatia: { name: 'Croatia', code: 'hr' },
		brazil: { name: 'Brazil', code: 'br' },
		france: { name: 'France', code: 'fr' },
		morocco: { name: 'Morocco', code: 'ma' },
		belgium: { name: 'Belgium', code: 'be' },
		italy: { name: 'Italy', code: 'it' },
		argentina: { name: 'Argentina', code: 'ar' },
		mexico: { name: 'Mexico', code: 'mx' },
		germany: { name: 'Germany', code: 'de' },
		norway: { name: 'Norway', code: 'no' },
		costaRica: { name: 'Costa Rica', code: 'cr' },
		serbia: { name: 'Serbia', code: 'rs' },
		ecuador: { name: 'Ecuador', code: 'ec' },
		ghana: { name: 'Ghana', code: 'gh' },
		wales: { name: 'Wales', code: 'gb-wls' },
		canada: { name: 'Canada', code: 'ca' },
		denmark: { name: 'Denmark', code: 'dk' },
		cameroon: { name: 'Cameroon', code: 'cm' },
		poland: { name: 'Poland', code: 'pl' },
		senegal: { name: 'Senegal', code: 'sn' },
		tunisia: { name: 'Tunisia', code: 'tn' },
		switzerland: { name: 'Switzerland', code: 'ch' },
		peru: { name: 'Peru', code: 'pe' },
		qatar: { name: 'Qatar', code: 'qa' },
		sweden: { name: 'Sweden', code: 'se' },
		austria: { name: 'Austria', code: 'at' }
	};

	export const ROUNDS: Round[] = [
		{
			name: 'Round of 32',
			matches: [
				{
					id: 'w-r32-1',
					home: { team: TEAMS.spain, score: 3 },
					away: { team: TEAMS.costaRica, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-2',
					home: { team: TEAMS.japan, score: 2 },
					away: { team: TEAMS.serbia, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-r32-3',
					home: { team: TEAMS.netherlands, score: 2 },
					away: { team: TEAMS.ecuador, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-4',
					home: { team: TEAMS.ghana, score: 2 },
					away: { team: TEAMS.portugal, score: 3 },
					winner: 'away'
				},
				{
					id: 'w-r32-5',
					home: { team: TEAMS.england, score: 4 },
					away: { team: TEAMS.wales, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-6',
					home: { team: TEAMS.canada, score: 0 },
					away: { team: TEAMS.uruguay, score: 2 },
					winner: 'away'
				},
				{
					id: 'w-r32-7',
					home: { team: TEAMS.croatia, score: 1 },
					away: { team: TEAMS.denmark, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-8',
					home: { team: TEAMS.brazil, score: 3 },
					away: { team: TEAMS.cameroon, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-r32-9',
					home: { team: TEAMS.france, score: 2 },
					away: { team: TEAMS.poland, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-r32-10',
					home: { team: TEAMS.senegal, score: 0 },
					away: { team: TEAMS.morocco, score: 1 },
					winner: 'away'
				},
				{
					id: 'w-r32-11',
					home: { team: TEAMS.belgium, score: 2 },
					away: { team: TEAMS.tunisia, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-12',
					home: { team: TEAMS.switzerland, score: 1 },
					away: { team: TEAMS.italy, score: 3 },
					winner: 'away'
				},
				{
					id: 'w-r32-13',
					home: { team: TEAMS.argentina, score: 2 },
					away: { team: TEAMS.peru, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r32-14',
					home: { team: TEAMS.qatar, score: 0 },
					away: { team: TEAMS.mexico, score: 1 },
					winner: 'away'
				},
				{
					id: 'w-r32-15',
					home: { team: TEAMS.germany, score: 4 },
					away: { team: TEAMS.sweden, score: 2 },
					winner: 'home'
				},
				{
					id: 'w-r32-16',
					home: { team: TEAMS.austria, score: 1 },
					away: { team: TEAMS.norway, score: 2 },
					winner: 'away'
				}
			]
		},
		{
			name: 'Round of 16',
			matches: [
				{
					id: 'w-r16-1',
					home: { team: TEAMS.spain, score: 2 },
					away: { team: TEAMS.japan, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r16-2',
					home: { team: TEAMS.netherlands, score: 1 },
					away: { team: TEAMS.portugal, score: 3 },
					winner: 'away'
				},
				{
					id: 'w-r16-3',
					home: { team: TEAMS.england, score: 2 },
					away: { team: TEAMS.uruguay, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-r16-4',
					home: { team: TEAMS.croatia, score: 0 },
					away: { team: TEAMS.brazil, score: 1 },
					winner: 'away'
				},
				{
					id: 'w-r16-5',
					home: { team: TEAMS.france, score: 3 },
					away: { team: TEAMS.morocco, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-r16-6',
					home: { team: TEAMS.belgium, score: 1 },
					away: { team: TEAMS.mexico, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r16-7',
					home: { team: TEAMS.argentina, score: 2 },
					away: { team: TEAMS.peru, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-r16-8',
					home: { team: TEAMS.germany, score: 1, penalties: 4 },
					away: { team: TEAMS.norway, score: 1, penalties: 2 },
					winner: 'home'
				}
			]
		},
		{
			name: 'Quarter-finals',
			matches: [
				{
					id: 'w-qf-1',
					home: { team: TEAMS.spain, score: 1 },
					away: { team: TEAMS.portugal, score: 0 },
					winner: 'home'
				},
				{
					id: 'w-qf-2',
					home: { team: TEAMS.england, score: 2 },
					away: { team: TEAMS.brazil, score: 3 },
					winner: 'away'
				},
				{
					id: 'w-qf-3',
					home: { team: TEAMS.france, score: 2 },
					away: { team: TEAMS.italy, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-qf-4',
					home: { team: TEAMS.argentina, score: 3 },
					away: { team: TEAMS.germany, score: 1 },
					winner: 'home'
				}
			]
		},
		{
			name: 'Semi-finals',
			matches: [
				{
					id: 'w-sf-1',
					home: { team: TEAMS.spain, score: 2 },
					away: { team: TEAMS.brazil, score: 1 },
					winner: 'home'
				},
				{
					id: 'w-sf-2',
					home: { team: TEAMS.france, score: 0, penalties: 3 },
					away: { team: TEAMS.argentina, score: 0, penalties: 4 },
					winner: 'away'
				}
			]
		},
		{
			name: 'Final',
			matches: [
				{
					id: 'w-f-1',
					home: { team: TEAMS.spain, score: 2 },
					away: { team: TEAMS.argentina, score: 1 },
					winner: 'home'
				}
			]
		}
	];
</script>

<script lang="ts">
	import { Shield } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PANEL } from '../../ease';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { createHoverGesture, type HoverGesture } from '../../hooks/use-hover-gesture';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { createTapGesture, type TapGesture } from '../../hooks/use-tap-gesture';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	let { rounds, initialRound = 0, class: className, labels }: KnockoutWheelProps = $props();

	const t = useMessages('knockoutWheel', knockoutWheelMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const uid = untrack(() => `beui-wheel-${Math.random().toString(36).slice(2, 10)}`);

	let svgEl = $state<SVGSVGElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	// 63 flags for a 32-team draw, and SVG <image> has no lazy attribute - so the
	// requests wait until the wheel is nearly on screen.
	const inView = useInView(() => svgEl, { once: true, amount: 0, margin: '300px' });

	// Hover, tap and focus are tracked apart. Sharing one slot let a stray mouse
	// move clear the isolation while a node still held focus, and a tap has to
	// outlive the pointerleave that a finger fires the moment it lifts.
	let hovered = $state<string | null>(null);
	let pinned = $state<string | null>(null);
	let focused = $state<string | null>(null);
	const active = $derived(hovered ?? pinned ?? focused);

	// Everything downstream reads the trimmed catalog, so the kept round's own
	// teams become the rim and the sr-only list matches what's drawn.
	const visible = $derived.by(() => {
		const from = Math.min(Math.max(initialRound, 0), Math.max(rounds.length - 1, 0));
		return from > 0 ? rounds.slice(from) : rounds;
	});

	const wheel = $derived(buildWheel(visible, t));
	const winners = $derived(championPath(visible));
	const activeNode = $derived(wheel.nodes.find((node) => node.id === active));
	// Pointing at one flag isolates that flag. Only at rest does the wheel fall
	// back to lighting the champion's whole run.
	const lit = $derived(activeNode ? new Set([activeNode.id]) : winners);

	// Ring-by-ring entrance: opacity tweens (React's overridden 0.24s) and scale
	// springs (folded SPRING_PANEL), delayed by depth. Dimming rides on its own
	// 0.18s tween so pointing at one flag re-renders two marks, not all 63.
	const enterOpts = {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	};
	type NodeMotion = {
		opacity: Tween<number>;
		scale: Spring<number>;
		dim: Tween<number>;
	};
	const nodeMotions = new Map<string, NodeMotion>();
	function nodeMotion(id: string): NodeMotion {
		let motion = nodeMotions.get(id);
		if (!motion) {
			const reduced = reduce.current;
			motion = {
				opacity: new Tween(reduced ? 1 : 0, { duration: 240, easing: easeOut }),
				scale: new Spring(reduced ? 1 : 0.6, enterOpts),
				dim: new Tween(1, { duration: 180, easing: easeOut })
			};
			nodeMotions.set(id, motion);
		}
		return motion;
	}

	const linkTweens = new Map<string, Tween<number>>();
	function linkTween(id: string): Tween<number> {
		let tween = linkTweens.get(id);
		if (!tween) {
			tween = new Tween(reduce.current ? 1 : 0, { duration: 300, easing: easeOut });
			linkTweens.set(id, tween);
		}
		return tween;
	}

	$effect(() => {
		const isReduce = reduce.current;
		const timers: ReturnType<typeof setTimeout>[] = [];
		for (const node of wheel.nodes) {
			const motion = nodeMotion(node.id);
			if (isReduce) {
				void motion.opacity.set(1, { duration: 0 });
				void motion.scale.set(1, { instant: true });
			} else {
				motion.opacity.set(1, {
					duration: 240,
					delay: node.depth * 60,
					easing: easeOut
				});
				timers.push(
					setTimeout(
						() => (motion.scale.target = 1),
						node.depth * 60
					)
				);
			}
		}
		for (const link of wheel.links) {
			const tween = linkTween(link.id);
			tween.set(1, {
				duration: isReduce ? 0 : 300,
				delay: isReduce ? 0 : link.depth * 60,
				easing: easeOut
			});
		}
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});

	$effect(() => {
		const litSet = lit;
		const isReduce = reduce.current;
		for (const node of wheel.nodes) {
			const motion = nodeMotion(node.id);
			const dimmed = litSet.size > 0 && !litSet.has(node.id);
			motion.dim.set(dimmed ? 0.38 : 1, {
				duration: isReduce ? 0 : 180,
				easing: easeOut
			});
		}
	});

	// Arrow keys follow the geometry: up walks toward the hub, down walks out to
	// a feeder, left/right go round the ring.
	const { ring, firstChild } = $derived.by(() => {
		const byDepth = new Map<number, WheelNode[]>();
		const child = new Map<string, WheelNode>();
		for (const node of wheel.nodes) {
			const peers = byDepth.get(node.depth) ?? [];
			peers.push(node);
			byDepth.set(node.depth, peers);
			if (node.parentId && !child.has(node.parentId)) child.set(node.parentId, node);
		}
		for (const peers of byDepth.values()) peers.sort((a, b) => a.angle - b.angle);
		return { ring: byDepth, firstChild: child };
	});

	const tabStop = $derived(activeNode?.id ?? wheel.nodes[0]?.id);

	function onKey(node: WheelNode, key: string) {
		if (!key.startsWith('Arrow')) return;
		const target =
			key === 'ArrowUp'
				? wheel.nodes.find((peer) => peer.id === node.parentId)
				: key === 'ArrowDown'
					? firstChild.get(node.id)
					: (() => {
							const peers = ring.get(node.depth) ?? [];
							if (peers.length < 2) return undefined;
							const at = peers.indexOf(node);
							const next = key === 'ArrowRight' ? at + 1 : at - 1;
							return peers[(next + peers.length) % peers.length];
						})();
		if (!target) return;
		// Focus moves; the focus handler lights the node it lands on.
		document.getElementById(`${uid}-${target.id}`)?.focus();
	}

	function togglePin(id: string) {
		pinned = pinned === id ? null : id;
	}

	function onFlag(target: Element) {
		return Boolean(stageEl?.contains(target) && target.closest('button'));
	}

	// A finger never leaves the flag it lit, so the isolation would hold for good.
	// The next pointerdown that isn't on a flag stands in for the pointer leaving.
	function unpin() {
		pinned = null;
		const focusEl = document.activeElement;
		if (focusEl instanceof HTMLElement && stageEl?.contains(focusEl)) focusEl.blur();
	}

	useDismiss({
		open: () => pinned !== null,
		onDismiss: () => unpin(),
		behavior: 'consume',
		isInside: (target) => onFlag(target)
	});

	// Round · teams · score for a decided match; a rim node is just a team.
	const captions = $derived(
		new Map(
			wheel.nodes.map((node) => [
				node.id,
				node.team == null
					? t('tbd')
					: node.round
						? t('caption', { round: keepTogether(node.round), match: node.label })
						: node.team.name
			])
		)
	);

	// Tooltip is hover-only by design, so touch gets the same label anchored to
	// the tapped flag. It flips to the far side near the rim so it stays on stage.
	const tapped = $derived(canHover.current ? undefined : activeNode);
	const tapAbove = $derived(tapped ? tapped.y > CENTER : false);

	// Per-anchor gestures: capture-phase state the click cannot report itself.
	const taps = new Map<string, TapGesture<boolean>>();
	function tapFor(id: string): TapGesture<boolean> {
		let gesture = taps.get(id);
		if (!gesture) {
			gesture = createTapGesture<boolean>();
			taps.set(id, gesture);
		}
		return gesture;
	}
	const hovers = new Map<string, HoverGesture>();
	function hoverFor(id: string): HoverGesture {
		let gesture = hovers.get(id);
		if (!gesture) {
			gesture = createHoverGesture();
			hovers.set(id, gesture);
		}
		return gesture;
	}

	// The failed URL, not a boolean: a corrected logo on the same node should be
	// tried again rather than stay initials for the life of the wheel.
	let failedSrcs = $state(new Set<string>());
	function crestFailed(src: string) {
		if (failedSrcs.has(src)) return;
		failedSrcs = new Set(failedSrcs).add(src);
	}

	function clipIdFor(id: string) {
		return `${uid}-clip-${id.replace(/[^\w-]/g, '_')}`;
	}

	const champion = $derived(wheel.champion);
</script>

<div class={cn('w-full max-w-full overflow-x-auto overscroll-x-contain', className)}>
	<!-- Below the min width the rim's marks collapse too small to tell apart or
	     tap, so the wheel holds its size and pans instead. -->
	<div bind:this={stageEl} class="relative mx-auto w-full min-w-[32rem] max-w-[34rem]">
		<svg
			bind:this={svgEl}
			viewBox="0 0 {SIZE} {SIZE}"
			role="img"
			aria-label={champion
				? t('labelWithChampion', { team: champion.name })
				: t('label')}
			class="h-auto w-full touch-manipulation"
		>
			<defs>
				<radialGradient id={`${uid}-glow`}>
					<stop offset="0%" stop-color="var(--color-warning)" stop-opacity="0.14" />
					<stop offset="45%" stop-color="var(--color-warning)" stop-opacity="0.04" />
					<stop offset="100%" stop-color="var(--color-warning)" stop-opacity="0" />
				</radialGradient>
			</defs>

			{#if champion}
				<circle cx={CENTER} cy={CENTER} r={OUTER_R * 0.62} fill={`url(#${uid}-glow)`} />
			{/if}

			<g>
				{#each wheel.links as link (link.id)}
					<path
						d={link.d}
						fill="none"
						class="stroke-border-strong"
						style="opacity: {linkTween(link.id).current};"
					/>
				{/each}
			</g>

			{#each wheel.nodes as node (node.id)}
				{@const motion = nodeMotion(node.id)}
				{@const isLit = lit.has(node.id)}
				{@const resolved = node.team ? crestSrc(node.team) : null}
				{@const failed = resolved !== null && failedSrcs.has(resolved)}
				{@const src = failed ? null : resolved}
				{@const showFlag = src != null && inView.current}
				{@const box = node.team?.logo
					? { w: node.r * 1.44, h: node.r * 1.44, fit: 'xMidYMid meet' }
					: { w: node.r * 2.68, h: node.r * 2, fit: 'xMidYMid slice' }}
				<g
					style="opacity: {motion.opacity.current}; transform: scale({motion.scale.current}); transform-box: fill-box; transform-origin: center;"
				>
					{#if node.depth === 0 && champion}
						<g
							transform={`translate(${CENTER - TROPHY_SIZE / 2}, ${CENTER - HUB_R - TROPHY_GAP - TROPHY_SIZE})`}
						>
							<path d={TROPHY_PATH} class="fill-warning" />
						</g>
					{/if}
					<!-- Stays opaque at every state: links route underneath. -->
					<circle cx={node.x} cy={node.y} r={node.r} class="fill-card" />
					<g style="opacity: {motion.dim.current};">
						{#if showFlag && src}
							<clipPath id={clipIdFor(node.id)}>
								<circle cx={node.x} cy={node.y} r={node.r} />
							</clipPath>
							<image
								href={src}
								x={node.x - box.w / 2}
								y={node.y - box.h / 2}
								width={box.w}
								height={box.h}
								clip-path={`url(#${clipIdFor(node.id)})`}
								preserveAspectRatio={box.fit}
								onerror={() => crestFailed(src)}
							/>
						{:else if node.team}
							<text
								x={node.x}
								y={node.y}
								text-anchor="middle"
								dominant-baseline="central"
								font-size={Math.max(node.r * 0.8, INITIALS_MIN)}
								class="fill-muted-foreground font-medium"
							>
								{initials(node.team.name)}
							</text>
						{:else}
							<g transform={`translate(${node.x - node.r * 0.7}, ${node.y - node.r * 0.7})`}>
								<Shield
									width={node.r * 1.4}
									height={node.r * 1.4}
									class="fill-current text-muted-foreground/50"
								/>
							</g>
						{/if}
					</g>
					<circle
						cx={node.x}
						cy={node.y}
						r={node.r}
						fill="none"
						stroke-width={isLit ? 2 : 1}
						class={isLit ? 'stroke-foreground' : 'stroke-border'}
					/>
				</g>
			{/each}
		</svg>

		<!-- An SVG <g> can't anchor a Tooltip, so each flag gets an invisible
		     HTML hit area laid over it in percentage units. -->
		{#each wheel.nodes as node (node.id)}
			{@const caption = captions.get(node.id) ?? ''}
			{#snippet cap()}{caption}{/snippet}
			{#snippet anchorButton()}
				<button
					type="button"
					id={`${uid}-${node.id}`}
					tabindex={node.id === tabStop ? 0 : -1}
					aria-label={caption}
					onkeydown={(event: KeyboardEvent) => {
						// A key press starts a keyboard activation, which never had a
						// pointer behind it, so it must drop any tap record.
						tapFor(node.id).drop();
						if (!event.key.startsWith('Arrow')) return;
						event.preventDefault();
						onKey(node, event.key);
					}}
					onfocus={() => (focused = node.id)}
					onblur={() => {
						if (focused === node.id) focused = null;
					}}
					onpointerenter={(event) => {
						if (hoverFor(node.id).enter(event)) hovered = node.id;
					}}
					onpointerleave={(event) => {
						if (hoverFor(node.id).leave(event)) hovered = null;
					}}
					onpointerdown={(event) => {
						tapFor(node.id).start(event, node.id === pinned);
					}}
					onpointercancel={() => tapFor(node.id).drop()}
					onclick={(event: MouseEvent & { currentTarget: HTMLButtonElement }) => {
						const gesture = tapFor(node.id).take();
						// A hovering pointer lit the flag on its way in and puts it out
						// on the way past; only a gesture without a hover pins one.
						if (!gesture || gesture.pointerType === 'mouse') return;
						togglePin(node.id);
						if (gesture.state) event.currentTarget.blur();
					}}
					class="block h-full w-full rounded-full outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				></button>
			{/snippet}
			<div
				class="absolute"
				style="left: {pct(node.x - node.r)}; top: {pct(node.y - node.r)}; width: {pct(
					node.r * 2
				)}; height: {pct(node.r * 2)};"
			>
				<!-- Touch never opens a Tooltip, so those devices skip mounting one
				     per flag and read the tapped label instead. -->
				{#if canHover.current}
					<Tooltip
						content={cap}
						side="top"
						class="max-w-[20rem] whitespace-normal text-balance break-words text-center"
					>
						{@render anchorButton()}
					</Tooltip>
				{:else}
					{@render anchorButton()}
				{/if}
			</div>
		{/each}

		{#if tapped}
			<p
				in:tappedInOut={{ reduce: reduce.current }}
				out:tappedInOut={{ reduce: reduce.current }}
				style="left: {pct(tapped.x)}; top: {pct(tapped.y + (tapAbove ? -tapped.r : tapped.r))};"
				class={cn(
					'pointer-events-none absolute z-10 w-max max-w-[min(18rem,80vw)] -translate-x-1/2 rounded-2xl border border-border bg-background px-3 py-1 text-center text-xs font-medium text-balance break-words text-foreground shadow-lg',
					tapAbove ? '-translate-y-[calc(100%+8px)]' : 'translate-y-2'
				)}
			>
				{captions.get(tapped.id)}
			</p>
		{/if}
	</div>

	<!-- role="img" prunes the svg's descendants, so every result is restated here. -->
	<div class="sr-only">
		{#each [...visible].reverse() as round (round.name)}
			<ul aria-label={round.name}>
				{#each round.matches as match (match.id)}
					<li>{matchLabel(match, t)}</li>
				{/each}
			</ul>
		{/each}
	</div>
</div>
