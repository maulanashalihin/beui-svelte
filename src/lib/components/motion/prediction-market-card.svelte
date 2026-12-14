<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const predictionMarketCardMessages = {
		payoutHint:
			'Potential payout per $1 if this outcome wins, including your stake. Before fees; based on the displayed price.',
		payoutFor: 'Potential payout for {outcome}',
		volume: '{volume} vol.',
		bookmark: 'Bookmark {title}',
		trade: 'Trade {outcome} at {percent}%',
		percent: '{percent}%',
		yes: 'Yes',
		no: 'No'
	};

	export type PredictionMarketCardMessages = typeof predictionMarketCardMessages;

	export interface PredictionMarketCardOutcome {
		/** Unique key, sent back as `outcomeId` when the outcome is picked. */
		id: string;
		/** Outcome name shown in the row and the trade button's accessible name. */
		label: string;
		/** Probability between 0 and 1. */
		probability: number;
		/** Image or icon shown in a round frame before the label. */
		icon?: Snippet;
		/** Optional team color for the compact probability line. */
		color?: string;
	}

	export interface PredictionMarketCardSelection {
		/** The `id` of the outcome that was picked. */
		outcomeId: string;
		/** The side picked. The card's outcome buttons always send "yes". */
		side: 'yes' | 'no';
	}

	export interface PredictionMarketCardProps {
		/** Market question shown as the card heading. */
		title: string;
		/** Image or icon shown in a round frame beside the title. */
		icon?: Snippet;
		/** Category label shown under the title, after the status. */
		category?: string;
		/** Preformatted trading volume shown in the footer, e.g. "$2.4M". */
		volume: string;
		/** Chronological volume samples for the optional footer sparkline. */
		volumeHistory?: number[];
		/** A scheduled time or live match status. */
		status?: string;
		/** Show the status in red with a dot, for a match in progress. Default: false */
		live?: boolean;
		/** Outcomes listed with their probability, payout and trade button. */
		outcomes: PredictionMarketCardOutcome[];
		/** Called on each outcome CTA click; the card keeps no selected state. */
		onOutcomeClick?: (value: PredictionMarketCardSelection) => void;
		/** Whether the market is bookmarked (`bind:bookmarked`). */
		bookmarked?: boolean;
		/** The initial bookmark state when uncontrolled. Default: false */
		defaultBookmarked?: boolean;
		/** Called with the new state when the bookmark button is pressed. */
		onBookmarkChange?: (bookmarked: boolean) => void;
		/** Override any built-in string. */
		labels?: Partial<PredictionMarketCardMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function probabilityOf(value: number) {
		return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
	}
</script>

<script lang="ts">
	import { Bookmark } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';
	import Tooltip from './tooltip/tooltip.svelte';

	let {
		title,
		icon,
		category,
		volume,
		volumeHistory,
		status,
		live = false,
		outcomes,
		onOutcomeClick,
		bookmarked: bookmarkedProp = $bindable(),
		defaultBookmarked = false,
		onBookmarkChange,
		labels,
		class: className
	}: PredictionMarketCardProps = $props();

	const t = useMessages('predictionMarketCard', predictionMarketCardMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const titleId = `beui-pmc-${uid}-title`;
	const chartId = `beui-pmc-${uid}-chart`;

	const samples = $derived(volumeHistory?.filter(Number.isFinite) ?? []);
	const chartPoints = $derived.by(() => {
		if (samples.length <= 1) return null;
		const low = Math.min(...samples);
		const range = Math.max(...samples) - low;
		return samples
			.map(
				(sample, index) =>
					`${2 + (index / (samples.length - 1)) * 44},${18 - (range ? (sample - low) / range : 0.5) * 14}`
			)
			.join(' ');
	});

	let internalBookmark = $state(untrack(() => defaultBookmarked));
	const saved = $derived(bookmarkedProp === undefined ? internalBookmark : bookmarkedProp);

	// Probability bars: one tween per outcome, scaleX from the left.
	const barTweens = new Map<string, Tween<number>>();
	function barTween(id: string): Tween<number> {
		let tween = barTweens.get(id);
		if (!tween) {
			tween = new Tween(0, { duration: 250, easing: easeOut });
			barTweens.set(id, tween);
		}
		return tween;
	}
	$effect(() => {
		const isReduce = reduce.current;
		for (const outcome of outcomes) {
			barTween(outcome.id).set(probabilityOf(outcome.probability), {
				duration: isReduce ? 0 : 250,
				easing: easeOut
			});
		}
	});

	// Press feedback per trade button, keyed by outcome.
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const pressSprings = new Map<string, Spring<number>>();
	function pressSpring(id: string): Spring<number> {
		let spring = pressSprings.get(id);
		if (!spring) {
			spring = new Spring(1, pressOpts);
			pressSprings.set(id, spring);
		}
		return spring;
	}

	// Hover/focus swap state, held by outcome id (one button lit at a time).
	let hoveredId = $state<string | null>(null);
	let focusedId = $state<string | null>(null);

	function bookmarkOutIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 220,
			easing: easeOut,
			css: (tt: number) => {
				const pop = params.reduce ? 1 : 1 + 0.2 * Math.sin(Math.PI * tt);
				return `opacity: ${tt}; transform: scale(${pop});`;
			}
		};
	}
</script>

{#snippet payoutTip()}{t('payoutHint')}{/snippet}

<article
	aria-labelledby={titleId}
	class={cn(
		'flex h-full w-full min-w-0 flex-col overflow-hidden rounded-3xl bg-card text-foreground',
		className
	)}
>
	<header class="flex shrink-0 items-center gap-3 px-4 py-3">
		{#if icon}
			<div
				aria-hidden="true"
				class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-foreground"
			>
				{@render icon()}
			</div>
		{/if}
		<div class="min-w-0 flex-1">
			<h3 id={titleId} class="font-display text-base leading-snug font-medium tracking-tight break-words">
				{title}
			</h3>
			<p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
				{#if status}
					<span class={cn('inline-flex items-center gap-1.5', live && 'text-rose-500')}>
						{#if live}
							<span aria-hidden="true" class="size-1.5 rounded-full bg-current"></span>
						{/if}
						{status}
					</span>
				{/if}
				{#if status && category}
					<span aria-hidden="true">·</span>
				{/if}
				{#if category}
					<span>{category}</span>
				{/if}
			</p>
		</div>
	</header>

	<div class="mx-2 mb-2 flex flex-1 flex-col rounded-2xl bg-background px-4 py-3">
		<div class="flex flex-1 flex-col justify-center gap-3">
			{#each outcomes as outcome, index (outcome.id)}
				{@const positive = index % 2 === 0}
				{@const cents = Math.round(probabilityOf(outcome.probability) * 100)}
				{@const showAction =
					(canHover.current && hoveredId === outcome.id) || focusedId === outcome.id}
				<div class="space-y-1">
					<div class="flex min-h-10 items-center gap-2">
						{#if outcome.icon}
							<span
								aria-hidden="true"
								class="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted"
							>
								{@render outcome.icon()}
							</span>
						{/if}
						<span class="min-w-0 flex-1 text-sm font-medium break-words">{outcome.label}</span>
						<Tooltip content={payoutTip} class="w-44 text-center leading-relaxed whitespace-normal">
							<button
								type="button"
								aria-label={t('payoutFor', { outcome: outcome.label })}
								class="-mx-2 shrink-0 rounded-full px-2 py-2 text-sm tabular-nums text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
							>
								{probabilityOf(outcome.probability) > 0
									? `${(1 / probabilityOf(outcome.probability)).toFixed(1)}×`
									: '–'}
							</button>
						</Tooltip>
						<button
							type="button"
							aria-label={t('trade', { outcome: outcome.label, percent: cents })}
							onclick={() => onOutcomeClick?.({ outcomeId: outcome.id, side: 'yes' })}
							onpointerenter={(event) => {
								if (event.pointerType !== 'touch') hoveredId = outcome.id;
							}}
							onpointerleave={() => {
								if (hoveredId === outcome.id) hoveredId = null;
								pressSpring(outcome.id).target = 1;
							}}
							onfocus={(event) => {
								if (event.currentTarget.matches(':focus-visible')) focusedId = outcome.id;
							}}
							onblur={() => {
								if (focusedId === outcome.id) focusedId = null;
							}}
							onpointerdown={() => {
								if (!reduce.current) pressSpring(outcome.id).target = 0.96;
							}}
							onpointerup={() => (pressSpring(outcome.id).target = 1)}
							onpointercancel={() => (pressSpring(outcome.id).target = 1)}
							class={cn(
								'relative flex min-h-10 min-w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background px-3 text-sm font-medium text-foreground shadow-[0_3px_0] transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-offset-2',
								positive &&
									'shadow-emerald-500/20 border-emerald-500/25 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400',
								!positive &&
									'shadow-rose-500/20 border-rose-500/25 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-400'
							)}
							style="transform: scale({pressSpring(outcome.id).current});"
						>
							<ActionSwapText
								value={showAction ? 'action' : String(cents)}
								text={showAction ? (positive ? t('yes') : t('no')) : t('percent', { percent: cents })}
								animation="roll"
							/>
						</button>
					</div>
					<div aria-hidden="true" class="h-0.5 w-24 overflow-hidden rounded-full">
						<div
							class="h-full origin-left rounded-full bg-emerald-300/70 dark:bg-emerald-400/40"
							style="transform: scaleX({barTween(outcome.id).current});{outcome.color
								? ` background-color: ${outcome.color};`
								: ''}"
						></div>
					</div>
				</div>
			{/each}
		</div>

		<footer class="mt-2 flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
			{#if chartPoints}
				<svg
					aria-hidden="true"
					viewBox="0 0 48 22"
					class="h-5 w-12 shrink-0 text-emerald-500 dark:text-emerald-400"
					fill="none"
				>
					<defs>
						<linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stop-color="currentColor" stop-opacity="0.22" />
							<stop offset="100%" stop-color="currentColor" stop-opacity="0" />
						</linearGradient>
					</defs>
					<polygon points={`2,22 ${chartPoints} 46,22`} fill={`url(#${chartId})`} />
					<polyline
						points={chartPoints}
						stroke="currentColor"
						stroke-width="1.75"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			{/if}
			<span class="shrink-0">{t('volume', { volume })}</span>
			<button
				type="button"
				aria-label={t('bookmark', { title })}
				aria-pressed={saved}
				onclick={() => {
					const next = !saved;
					if (bookmarkedProp === undefined) internalBookmark = next;
					else bookmarkedProp = next;
					onBookmarkChange?.(next);
				}}
				class={cn(
					'ml-auto flex size-9 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.85]',
					saved && 'text-foreground'
				)}
			>
				{#key saved}
					<span
						in:bookmarkOutIn={{ reduce: reduce.current }}
						class="grid place-items-center"
					>
						<Bookmark aria-hidden="true" class={cn('size-4', saved && 'fill-current')} />
					</span>
				{/key}
			</button>
		</footer>
	</div>
</article>
