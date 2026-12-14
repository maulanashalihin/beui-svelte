import { untrack } from 'svelte';
import { createGameSounds, type GameSounds } from '../../../game-sounds';
import { useMessages } from '../../../hooks/use-messages.svelte';
import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
import {
	floor2,
	formatMultiplier,
	formatShort,
	PRESS_GUARD
} from '../casino/game-parts.svelte';
import { crashMessages, type CrashMessages } from './messages';

export interface CrashProps {
	/** Multiplier to cash out at automatically (controlled via `bind:autoCashOut`), or null for manual play. Applies from the next round. */
	autoCashOut?: number | null;
	/** Initial auto cash-out when uncontrolled. Default null (off). */
	defaultAutoCashOut?: number | null;
	/** Called when the Auto menu changes between rounds. */
	onAutoCashOutChange?: (autoCashOut: number | null) => void;
	/**
	 * Decides each round's crash point, called once when the round starts.
	 * Return a number, or a Promise for one (a server round, a provably fair
	 * hash): the main button shows Starting… until it settles, and a rejection
	 * returns to Start. Values below 1 or not finite become 1, and values are
	 * floored to two decimals. Default `crashPoint()`. Ignored when `crashAt`
	 * is passed.
	 */
	getCrashPoint?: () => number | Promise<number>;
	/**
	 * Live rounds (controlled), for a server that keeps the crash point secret
	 * until it happens: the round `onStart` was given and its crash point once
	 * revealed, or null. A round flies open-ended until its own crash point
	 * arrives; a value for any other round is ignored, so a reveal from last
	 * round can't end this one. A value at or below the current multiplier
	 * crashes at once, at that value, and a cash out above it never happened:
	 * the round ends lost and `onCashOut` is not called. A value still ahead
	 * means the display is behind the server: the flight runs out to it
	 * quickly and takes no more hand cash outs (an auto target below it still
	 * pays). Whether a round is live is fixed when it starts; dropping
	 * `crashAt` mid-round ends it at the current multiplier.
	 */
	crashAt?: CrashReveal | null;
	/** Called when the player starts a round, before its crash point is known, with the round's number (unique on the page). */
	onStart?: (round: number) => void;
	/**
	 * Called when the player cashes out, by hand or automatically. In a live
	 * round it waits until the crash point is revealed, so it only fires for a
	 * cash out that stands.
	 */
	onCashOut?: (multiplier: number) => void;
	/** Called when the round crashes, with the cash-out multiplier or null if the player was still in. */
	onCrash?: (crashPoint: number, cashedOut: number | null) => void;
	/** Play synthesized sounds (controlled via `bind:sound`): a climbing chime at each milestone (2× to 5×, then 10×, 20×, 50×…), a cash-out arpeggio and a crash blast. */
	sound?: boolean;
	/** Initial sound state when uncontrolled. Default false. */
	defaultSound?: boolean;
	/** Called when the sound button is toggled. */
	onSoundChange?: (sound: boolean) => void;
	/** Accessible name for the game. Default "Crash". */
	'aria-label'?: string;
	/** Override built-in text for this instance. */
	labels?: Partial<CrashMessages>;
	/** Classes merged onto the root element. */
	class?: string;
}

export type CrashPhase = 'idle' | 'starting' | 'running' | 'crashed';

/** A live round's crash point, tagged with the round `onStart` was given. */
export interface CrashReveal {
	/** Round number from `onStart`; a reveal for any other round is ignored. */
	round: number;
	/** Multiplier the round crashes at, such as 2.5 for 2.5×. */
	value: number;
}

// The game every Crash design shares: the clock, the crash point, cashing out,
// milestones, history, sound and announcements. A design only draws it.

// The multiplier grows exponentially: 2× after 5.8s, 10× after 19s.
export const GROWTH = 0.12;
export const growth = (seconds: number) => Math.exp(GROWTH * seconds);
export const timeAt = (multiplier: number) => Math.log(multiplier) / GROWTH;
const MAX_CRASH = 1_000_000;
// The highest multiplier a round can show: a passed crash point settles no
// higher, and an open live round stops climbing here (about 32 minutes in)
// rather than overflowing to Infinity.
const CEILING = 1e100;

/**
 * A crash point from one uniform draw in [0, 1): the round reaches `m` with
 * probability (1 − houseEdge) / m, floored to two decimals and capped at
 * 1,000,000×. The default edge of 0 is a fair game. Pass your own `random`
 * for a seeded or provably fair round, for example the first 52 bits of a
 * round's HMAC-SHA256: `crashPoint(() => parseInt(hash.slice(0, 13), 16) / 2 ** 52, 0.01)`.
 */
export function crashPoint(random: () => number = Math.random, houseEdge = 0) {
	const edge = Math.min(Math.max(houseEdge, 0), 1);
	return Math.min(MAX_CRASH, Math.max(1, Math.floor((100 * (1 - edge)) / (1 - random())) / 100));
}

/**
 * A passed crash point as the game plays it: at least 1 and floored to two
 * decimals, the way crash games display them. The round ends on exactly the
 * caller's value up to the 1e100 ceiling; `crashPoint()` caps at 1,000,000.
 * Anything not finite plays as 1.
 */
const settle = (point: number) => {
	if (!Number.isFinite(point)) return 1;
	return Math.max(1, floor2(Math.min(point, CEILING)));
};

/**
 * Multipliers announced (and chimed) while the player is in: 2× to 5×, then
 * 10×, 20×, 50×, 100× and on, so a long flight stays quiet enough to follow.
 */
export function milestone(index: number) {
	if (index < 4) return index + 2;
	return ([10, 20, 50][(index - 4) % 3] ?? 10) * 10 ** Math.floor((index - 4) / 3);
}

// Auto cash-out targets offered in the menu, after Off.
export const AUTO_STEPS = [1.5, 2, 3, 5, 10, 25, 100];

// Skipping after a cash out runs the rest of the flight in at most this long.
const SKIP_TIME = 0.8;
// Round numbers, unique on the page, so a live reveal kept by the parent
// across a remount can't match a fresh round.
let rounds = 0;
const HISTORY = 12;

/** Getter bag the component passes in, so the hook follows prop changes. */
export interface UseCrashGameOptions {
	/** Getter for the `autoCashOut` prop (controlled value, undefined when uncontrolled). */
	getAutoCashOut: () => number | null | undefined;
	/** Getter for the initial `defaultAutoCashOut` prop. */
	getDefaultAutoCashOut: () => number | null | undefined;
	/** Setter for the bindable `autoCashOut` prop. */
	setAutoCashOut: (value: number | null) => void;
	/** Getter for the `onAutoCashOutChange` callback. */
	getOnAutoCashOutChange: () => CrashProps['onAutoCashOutChange'];
	/** Getter for the `getCrashPoint` callback. */
	getCrashPoint: () => CrashProps['getCrashPoint'];
	/** Getter for the `crashAt` prop (undefined unless the round is live). */
	getCrashAt: () => CrashProps['crashAt'];
	/** Getter for the `onStart` callback. */
	getOnStart: () => CrashProps['onStart'];
	/** Getter for the `onCashOut` callback. */
	getOnCashOut: () => CrashProps['onCashOut'];
	/** Getter for the `onCrash` callback. */
	getOnCrash: () => CrashProps['onCrash'];
	/** Getter for the `sound` prop (controlled value, undefined when uncontrolled). */
	getSound: () => boolean | undefined;
	/** Getter for the initial `defaultSound` prop. */
	getDefaultSound: () => boolean | undefined;
	/** Setter for the bindable `sound` prop. */
	setSound: (value: boolean) => void;
	/** Getter for the `onSoundChange` callback. */
	getOnSoundChange: () => CrashProps['onSoundChange'];
	/** Getter for the `labels` overrides. */
	getLabels: () => Partial<CrashMessages> | undefined;
}

export function useCrashGame(options: UseCrashGameOptions) {
	const text = useMessages('crash', crashMessages, () => options.getLabels());
	const reduceHook = useReducedMotion();
	const isLiveProp = () => options.getCrashAt() !== undefined;
	let internalAuto = $state<number | null>(untrack(() => options.getDefaultAutoCashOut() ?? null));
	const auto = $derived.by(() => {
		const raw = options.getAutoCashOut() === undefined ? internalAuto : options.getAutoCashOut();
		return raw === null || raw === undefined || !Number.isFinite(raw)
			? null
			: Math.max(1.01, floor2(raw));
	});
	let phase = $state<CrashPhase>('idle');
	let round = $state(0);
	let elapsed = $state(0);
	let cashed = $state<number | null>(null);
	// Seconds into the flight at the cash out. The value is floored to two
	// decimals, so a design that counts steps (Tower's blocks) needs the time.
	let cashedT = $state<number | null>(null);
	let crashedAt = $state<number | null>(null);
	let history = $state<{ id: number; value: number }[]>([]);
	let announcement = $state('');
	// Counts milestones passed this round; each one pulses the readout.
	let pulse = $state(0);
	// The auto target locked in when the round started.
	let roundAuto = $state<number | null>(null);
	// The flight lives in a plain object so each frame can read and advance it.
	// The crash point stays out of reactive state until it is reached.
	// `pressTime` is the last take-off, cash-out press or crash, in
	// performance.now() ms. `held` is a live cash out waiting on the crash
	// point before `onCashOut` hears of it.
	const flight = {
		round: 0,
		live: false,
		t: 0,
		rate: 1,
		crash: 1,
		auto: null as number | null,
		milestone: 0,
		pressTime: Number.NEGATIVE_INFINITY,
		held: false
	};
	let cashedValue: number | null = null;
	// A round is in progress from Start until it crashes or fails to start. A
	// plain flag, not reactive state: two clicks in one frame both see the old
	// phase, so a second start would ask for a second crash point (a second
	// server round), and a click landing just after the crash frame would
	// cash out a round that has already ended.
	let busy = false;
	// Drops a crash point that settles after unmount.
	let alive = true;
	$effect(() => {
		alive = true;
		return () => {
			alive = false;
		};
	});

	let internalSound = $state(untrack(() => options.getDefaultSound() ?? false));
	const soundOn = $derived(options.getSound() ?? internalSound);
	let player: GameSounds | null = null;
	const getPlayer = () => {
		if (!player) player = createGameSounds();
		return player;
	};
	$effect(() => {
		return () => {
			player?.dispose();
			player = null;
		};
	});

	const running = $derived(phase === 'running');
	const starting = $derived(phase === 'starting');
	const crashed = $derived(phase === 'crashed');
	// Unknown only in a live round the server hasn't ended yet. From the
	// round's own mode, which a prop change mid-round doesn't move.
	const roundLive = $derived.by(() => {
		void phase;
		void round;
		return flight.live;
	});
	const crashKnown = $derived(!roundLive || options.getCrashAt()?.round === round);
	// A live round the server has ended while the display catches up.
	const overtaken = $derived(running && roundLive && crashKnown);
	const t = $derived(crashed && crashedAt !== null ? timeAt(crashedAt) : elapsed);
	const multiplier = $derived(crashed && crashedAt !== null ? crashedAt : floor2(growth(t)));

	function cashOut(value: number, time: number) {
		if (!busy || cashedValue !== null) return;
		cashedValue = value;
		cashed = value;
		cashedT = time;
		announcement = text('announceCashedOut', { multiplier: formatMultiplier(value) });
		if (soundOn) getPlayer().cashOut();
		// A live cash out stands only if the crash point turns out above it.
		if (Number.isFinite(flight.crash)) options.getOnCashOut()?.(value);
		else flight.held = true;
	}

	// Takes off once the crash point is settled (Infinity: not yet revealed).
	function fly(id: number, crash: number) {
		flight.round = id;
		flight.live = isLiveProp();
		flight.t = 0;
		flight.rate = 1;
		flight.crash = crash;
		flight.auto = auto;
		flight.milestone = 0;
		flight.held = false;
		// pressTime is kept from start(): an async crash point can take a
		// while, and the first tap after it lands is a real cash out.
		phase = 'running';
		announcement =
			auto === null
				? text('announceStarted')
				: text('announceStartedAuto', { multiplier: formatMultiplier(auto) });
	}

	function start() {
		// From the busy flag, not render state: two clicks in one frame both
		// see the old phase, and a second start would ask for a second crash
		// point (a second server round).
		if (busy) return;
		busy = true;
		rounds += 1;
		const id = rounds;
		// Before any state changes: if it throws, the round never began and
		// the last one's result stays as it was.
		try {
			options.getOnStart()?.(id);
		} catch (error) {
			busy = false;
			throw error;
		}
		// The guard against a double tap on Start cashing out at once.
		flight.pressTime = performance.now();
		cashedValue = null;
		cashed = null;
		cashedT = null;
		crashedAt = null;
		elapsed = 0;
		pulse = 0;
		roundAuto = auto;
		round = id;
		if (soundOn) getPlayer().prepare();
		if (isLiveProp()) {
			fly(id, Number.POSITIVE_INFINITY);
			return;
		}
		let point: number | Promise<number>;
		try {
			const getPoint = options.getCrashPoint();
			point = getPoint ? getPoint() : crashPoint();
		} catch {
			point = Promise.reject();
		}
		if (typeof point === 'number') {
			fly(id, settle(point));
			return;
		}
		phase = 'starting';
		announcement = text('announceStarting');
		// Promise.resolve: a plain-JS caller may hand back something else.
		Promise.resolve(point).then(
			(value) => {
				if (alive) fly(id, settle(value));
			},
			() => {
				if (!alive) return;
				busy = false;
				phase = 'idle';
				announcement = text('announceStartFailed');
			}
		);
	}

	// Runs the rest of the flight quickly; reduced motion jumps to the crash.
	// A live round still waiting on its crash point can't be run out.
	function skip() {
		if (!Number.isFinite(flight.crash)) return;
		flight.rate = reduceHook.current ? 1e9 : Math.max(1, (timeAt(flight.crash) - flight.t) / SKIP_TIME);
	}

	function onFrame(dt: number) {
		// The round already ended: a frame booked before a throwing onCrash.
		if (!busy) return false;
		const f = flight;
		const wasIn = cashedValue === null;
		const crashAt = options.getCrashAt();
		// A live round's crash point lands whenever the server reveals it; one
		// already behind the plane crashes at once, at that value. One ahead is
		// a display running late: the server has crashed, so the flight runs
		// out to it like a skip.
		if (f.live && !Number.isFinite(f.crash) && crashAt?.round === f.round) {
			f.crash = settle(crashAt.value);
			f.rate = reduceHook.current ? 1e9 : Math.max(1, (timeAt(f.crash) - f.t) / SKIP_TIME);
			// The server's crash came before the player's cash out: it never
			// happened, so the round is lost after all.
			if (cashedValue !== null && cashedValue > f.crash) {
				cashedValue = null;
				cashed = null;
				cashedT = null;
				f.held = false;
			}
		}
		// The live round lost its crash point source mid-flight: nothing can
		// end it any more, so it ends here. A held cash out was never confirmed
		// by the server, so it doesn't stand.
		if (f.live && !isLiveProp() && !Number.isFinite(f.crash)) {
			f.crash = settle(growth(f.t));
			if (f.held) {
				f.held = false;
				cashedValue = null;
				cashed = null;
				cashedT = null;
			}
		}
		// A held live cash out stands now the crash point is known.
		if (f.held && Number.isFinite(f.crash) && cashedValue !== null) {
			f.held = false;
			options.getOnCashOut()?.(cashedValue);
		}
		const end = timeAt(f.crash);
		f.t = Math.min(end, f.t + dt * f.rate, timeAt(CEILING));
		const value = growth(f.t);
		if (cashedValue === null) {
			// A target at or below the crash point always pays, at the target.
			// The crash check covers a target equal to the crash point.
			if (f.auto !== null && f.auto <= f.crash && (value >= f.auto || f.t >= end)) {
				cashOut(f.auto, timeAt(f.auto));
			}
			// Finite: an open live round that runs for hours overflows to Infinity.
			// Not during a live run-out: the round is already decided.
			else if (
				f.rate === 1 &&
				f.t < end &&
				Number.isFinite(value) &&
				value >= milestone(f.milestone)
			) {
				// A long frame can cross several; only the last is told.
				while (value >= milestone(f.milestone + 1)) f.milestone++;
				announcement = formatShort(milestone(f.milestone));
				pulse += 1;
				f.milestone++;
				if (soundOn) getPlayer().gem(f.milestone);
			}
		}
		if (f.t < end) {
			elapsed = f.t;
			return true;
		}
		busy = false;
		f.pressTime = performance.now();
		crashedAt = f.crash;
		phase = 'crashed';
		history = [{ id: f.round, value: f.crash }, ...history].slice(0, HISTORY);
		announcement =
			cashedValue === null
				? text('announceLost', { multiplier: formatMultiplier(f.crash) })
				: `${wasIn ? `${text('announceCashedOut', { multiplier: formatMultiplier(cashedValue) })} ` : ''}${text('announceCrashed', { multiplier: formatMultiplier(f.crash) })}`;
		if (soundOn) getPlayer().mine();
		options.getOnCrash()?.(f.crash, cashedValue);
		return false;
	}

	$effect(() => {
		if (phase !== 'running') return;
		let last = performance.now();
		// performance.now(), not the frame timestamp, so both ends share one clock.
		let id = requestAnimationFrame(function step() {
			const now = performance.now();
			const dt = Math.max(0, now - last) / 1000;
			last = now;
			// The next frame is booked first, so a consumer callback that throws
			// can't stall a running round; the crash cancels it.
			id = requestAnimationFrame(step);
			if (!onFrame(dt)) cancelAnimationFrame(id);
		});
		return () => cancelAnimationFrame(id);
	});

	function setAuto(value: string) {
		const next = value === 'off' ? null : Number(value);
		if (options.getAutoCashOut() === undefined) internalAuto = next;
		else options.setAutoCashOut(next);
		options.getOnAutoCashOutChange()?.(next);
	}
	// A custom target from the prop gets its own option, so the menu can show it.
	const autoOptions = $derived(
		auto === null || AUTO_STEPS.includes(auto) ? AUTO_STEPS : [...AUTO_STEPS, auto].sort((a, b) => a - b)
	);

	function toggleSound() {
		const next = !soundOn;
		if (next) getPlayer().prepare();
		if (options.getSound() === undefined) internalSound = next;
		else options.setSound(next);
		options.getOnSoundChange()?.(next);
	}

	/** Start, cash out or skip, whichever the round is ready for. */
	function act() {
		const now = performance.now();
		// A double tap on Start mustn't cash out at 1.01×, nor a mashed cash out
		// skip or start the next round. An auto cash out doesn't count as a
		// press, so it can be skipped at once.
		if (starting || now - flight.pressTime < PRESS_GUARD) return;
		if (!running) start();
		else if (cashedValue === null) {
			// The server already ended this live round; the display is catching
			// up. `overtaken` covers the frame before onFrame takes the reveal.
			if (overtaken || (flight.live && Number.isFinite(flight.crash))) return;
			flight.pressTime = now;
			cashOut(floor2(growth(flight.t)), flight.t);
		} else skip();
	}
	const actionLabel = $derived(
		starting
			? text('starting')
			: running
				? cashed === null
					? overtaken
						? text('crashing')
						: text('cashOut', { multiplier: formatMultiplier(multiplier) })
					: crashKnown
						? text('skip')
						: text('waiting')
				: crashed
					? text('playAgain')
					: text('start')
	);
	/** The main action can't act right now: the crash point is still coming, or a live round is already over. */
	const actionBusy = $derived(
		starting || (running && cashed !== null && !crashKnown) || (overtaken && cashed === null)
	);

	// Red is kept for a loss: a crash after a cash out is no bad news.
	const lost = $derived(crashed && cashed === null);
	// At the end of a round the readout becomes the result: won or lost, the
	// number that counts, and one line of context.
	const eyebrow = $derived(
		text(
			lost
				? 'stateCrashed'
				: crashed
					? 'stateCashedOut'
					: running
						? 'stateFlying'
						: starting
							? 'stateStarting'
							: 'stateReady'
		)
	);
	// In flight the round's locked target, not a menu change made since.
	const shownAuto = $derived(running ? roundAuto : auto);
	const status = $derived(
		crashed
			? cashed !== null
				? // Within 10% of the crash is a close call.
					multiplier / cashed < 1.1
					? text('statusCloseCall', { multiplier: formatMultiplier(multiplier) })
					: text('statusFlewOn', { multiplier: formatMultiplier(multiplier) })
				: roundAuto !== null
					? text('statusShort', { target: formatShort(roundAuto) })
					: text('statusStillIn')
			: shownAuto !== null
				? text('statusAuto', { multiplier: formatMultiplier(shownAuto) })
				: running
					? text('statusFlying')
					: text('statusIdle')
	);

	// What a design marks ahead of the flight: the auto target until it pays
	// (the menu's choice while idle, the locked one in flight), and the last
	// round's crash point as a faint trace. Both are null when there is none.
	const target = $derived(cashed !== null || crashed ? null : running ? roundAuto : auto);
	const ghost = $derived((crashed ? history[1] : history[0])?.value ?? null);

	return {
		get reduce() {
			return reduceHook.current;
		},
		/** The built-in fair crash point decides the round, so "1 in m" odds hold. */
		get fair() {
			return !isLiveProp() && !options.getCrashPoint();
		},
		get target() {
			return target;
		},
		get ghost() {
			return ghost;
		},
		/** The auto target the current or last round played with. */
		get roundAuto() {
			return roundAuto;
		},
		get phase() {
			return phase;
		},
		get running() {
			return running;
		},
		get starting() {
			return starting;
		},
		get crashed() {
			return crashed;
		},
		get lost() {
			return lost;
		},
		/** A skip is running the rest of the flight out; scenery that streams with t would only flicker. */
		get skipping() {
			return running && flight.rate > 1;
		},
		/** Seconds into the flight, frozen at the crash. */
		get t() {
			return t;
		},
		get multiplier() {
			return multiplier;
		},
		get cashed() {
			return cashed;
		},
		/** Seconds into the flight at the cash out, or null. */
		get cashedT() {
			return cashedT;
		},
		get round() {
			return round;
		},
		get pulse() {
			return pulse;
		},
		get history() {
			return history;
		},
		get auto() {
			return auto;
		},
		get autoOptions() {
			return autoOptions;
		},
		setAuto,
		get soundOn() {
			return soundOn;
		},
		toggleSound,
		act,
		get actionLabel() {
			return actionLabel;
		},
		get actionBusy() {
			return actionBusy;
		},
		get eyebrow() {
			return eyebrow;
		},
		get status() {
			return status;
		},
		get announcement() {
			return announcement;
		},
		/** The game's built-in text, resolved for the current locale and `labels`. */
		text
	};
}

export type CrashGame = ReturnType<typeof useCrashGame>;
