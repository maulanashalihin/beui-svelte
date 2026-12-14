<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { PRIMARY_TEXT, formatMultiplier, formatShort, heat, HEAT_TEXT } from '../casino/game-parts.svelte';
	import type { CrashGame } from './use-crash-game.svelte';
	import type { CrashMiniatureProps } from './crash-parts.svelte';

	export interface CrashShellProps {
		/** The shared game (clock, cash out, history, sound) from `useCrashGame`. */
		game: CrashGame;
		/** Accessible name for the game region. */
		'aria-label': string;
		/** Classes merged onto the root element. */
		class?: string;
		/** The design's own stage, drawn inside the 10:7 stage box. */
		children?: Snippet;
		/** The design's own replay of the round on the result ticket. */
		miniature?: Snippet<[CrashMiniatureProps]>;
	}

	// The ticket rises once each design's crash (tumble, pop, topple: 0.6s to
	// 0.75s) has mostly played, the same receipt Mines ends on: a stub notched at a
	// dashed tear line, the outcome above, the round's figures and a miniature
	// of the flight below.
	const TICKET_DELAY = 0.7;
	// The tear line sits this far down; the side notches are cut there.
	const TEAR = 104;
	// A drop-shadow on the ticket's wrapper: the notch mask would clip a
	// box-shadow on the ticket itself.
	const TICKET_SHADOW =
		'[filter:drop-shadow(0_1px_1px_rgb(0_0_0/0.12))_drop-shadow(0_12px_16px_rgb(0_0_0/0.3))]';
	const NOTCH_MASK = `radial-gradient(circle 9px at 0 ${TEAR}px, transparent 98%, black), radial-gradient(circle 9px at 100% ${TEAR}px, transparent 98%, black)`;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Check, History as HistoryIcon } from 'lucide-svelte';
	import Button from '../button/button-base.svelte';
	import NumberTicker from '../number-ticker.svelte';
	import Select from '../select.svelte';
	import SelectContent from '../select-content.svelte';
	import SelectItem from '../select-item.svelte';
	import SelectTrigger from '../select-trigger.svelte';
	import SelectValue from '../select-value.svelte';
	import GameHistory from '../casino/game-history.svelte';
	import GameEyebrow from '../casino/game-eyebrow.svelte';
	import SoundToggle from '../casino/sound-toggle.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { growth } from './use-crash-game.svelte';
	import { STAGE_W } from './crash-parts.svelte';
	import { cn } from '../../../utils';

	let {
		game,
		'aria-label': ariaLabel,
		class: className,
		children,
		miniature
	}: CrashShellProps = $props();

	let mainEl = $state<HTMLButtonElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	// Written straight to the style, so a resize doesn't re-render the game.
	$effect(() => {
		const node = stageEl;
		if (!node) return;
		const measure = () => {
			const width = node.clientWidth;
			if (width > 0) node.style.setProperty('--crash-label', `${Math.max(10, (10 * STAGE_W) / width)}px`);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});
	// The ticket opens per round once the crash has played; tapping the stage
	// or Escape puts it away, and the next round clears it.
	let openRound = $state<number | null>(null);
	const resultShown = $derived(game.crashed && openRound === game.round);
	const presence = usePresence(() => resultShown, () => 160);
	$effect(() => {
		if (!game.crashed) return;
		const roundAtCrash = game.round;
		// Read when the round ends, so a reduced-motion change can't reopen a closed ticket.
		const delayMs = untrack(() => (game.reduce ? 0.15 : TICKET_DELAY) * 1000);
		const id = setTimeout(() => (openRound = roundAtCrash), delayMs);
		return () => clearTimeout(id);
	});
	function closeResult() {
		openRound = null;
		mainEl?.focus();
	}

	const finalValue = $derived(game.crashed && game.cashed !== null);
	const won = $derived(game.cashed !== null);
</script>

{#snippet ticketRow(rowLabel: string, rowValue: string)}
	<div class="flex justify-between gap-2 whitespace-nowrap">
		<dt class="text-muted-foreground">{rowLabel}</dt>
		<dd class="font-medium tabular-nums">{rowValue}</dd>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<section
	aria-label={ariaLabel}
	tabindex={-1}
	class={cn('w-full max-w-md outline-none', className)}
	onkeydown={(event) => {
		if (event.key !== 'Escape' || !resultShown) return;
		// An open Auto menu takes this Escape (it listens on window, after us).
		if (event.target instanceof Element && event.target.closest('[role="listbox"],[aria-expanded="true"]')) return;
		// Escape is used up here; an enclosing dialog must not close too.
		event.stopPropagation();
		closeResult();
	}}
>
	<!-- 24px card corners = 12px stage corners + 12px padding. -->
	<div class="flex flex-col gap-3 rounded-3xl border border-border p-3">
		<div class="flex h-8 items-center gap-2 pl-1">
			<HistoryIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted-foreground" stroke-width="2" />
			<!-- The game changes every frame; these take only what they show, so they skip those renders. -->
			<GameHistory
				history={game.history}
				reduce={game.reduce}
				aria-label={game.text('recentCrashes')}
				emptyLabel={game.text('recentEmpty')}
				class="min-w-0 flex-1"
			/>
			<SoundToggle on={game.soundOn} onToggle={game.toggleSound} label={game.text('sound')} />
		</div>
		<!-- A 10:7 stage in every design, so switching between them never
			jumps. A container: its width also fixes its height. -->
		<div bind:this={stageEl} class="@container relative aspect-[10/7] overflow-hidden rounded-xl bg-muted/40">
			{@render children?.()}
			<div class="pointer-events-none absolute top-4 left-4">
				<GameEyebrow
					label={game.eyebrow}
					eyebrowState={game.crashed ? (game.lost ? 'lost' : 'won') : game.running && game.cashed === null ? 'live' : 'idle'}
					reduce={game.reduce}
				/>
				<!-- Smaller on narrow stages, so the readout leaves the design room. -->
				<!--
					The live multiplier, warming as it climbs, that becomes the result at the
					crash: red and shaking on a loss, your cash out in primary on a win.
				-->
				<p
					class={cn(
						'mt-1 text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-150 @min-[20rem]:text-4xl [&>span]:origin-left',
						game.lost ? 'text-rose-600 dark:text-rose-400' : finalValue ? 'text-primary' : HEAT_TEXT[heat(game.multiplier)],
						game.lost && !game.reduce && 'beui-mult-shake'
					)}
				>
					{#key game.round}
						{#key finalValue ? 'final' : game.pulse}
							<span
								class={cn(
									'inline-block',
									game.reduce
										? 'beui-mult-fade'
										: finalValue
											? 'beui-mult-final'
											: game.pulse > 0
												? 'beui-mult-pulse'
												: undefined
								)}
							>
								{formatMultiplier(finalValue ? game.cashed ?? 1 : game.multiplier)}
							</span>
						{/key}
					{/key}
				</p>
				<div class="mt-2 flex h-6 items-center">
					{#key game.cashed !== null && !game.crashed ? 'cashed' : game.status}
						{#if game.cashed !== null && !game.crashed}
							<p
								class={cn(
									'inline-flex h-6 items-center gap-1 rounded-full bg-primary pr-2.5 pl-2 text-xs font-medium text-primary-foreground tabular-nums',
									game.reduce ? 'beui-status-fade' : 'beui-status-pop'
								)}
							>
								<Check aria-hidden="true" class="size-3.5" stroke-width="2.5" />
								{game.text('cashedBadge', { multiplier: formatMultiplier(game.cashed) })}
							</p>
						{:else}
							<p
								class={cn(
									'text-xs text-muted-foreground tabular-nums',
									game.reduce ? 'beui-status-fade' : 'beui-status-rise'
								)}
							>
								{game.status}
							</p>
						{/if}
					{/key}
				</div>
			</div>
			{#if presence.present}
				<button
					type="button"
					aria-label={game.text('hideResult')}
					onclick={closeResult}
					inert={!presence.isPresent || undefined}
					class={cn(
						'absolute inset-0 z-20 cursor-default bg-background/55 outline-none backdrop-blur-[2px] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
						presence.isPresent ? 'beui-ticket-fade' : 'beui-ticket-fade-out'
					)}
				></button>
				<div inert={!presence.isPresent} class="pointer-events-none absolute inset-0 z-20 grid place-items-center p-4">
					<div
						role="group"
						aria-label={game.text('result')}
						class={cn(
							'w-full max-w-[17rem]',
							TICKET_SHADOW,
							game.reduce ? undefined : presence.isPresent ? 'beui-ticket-in' : 'beui-ticket-out'
						)}
					>
						<div
							class="@container w-full rounded-2xl bg-card text-foreground @max-[17rem]:scale-[0.72] @min-[17rem]:@max-[21rem]:scale-[0.85]"
							style="--tw-mask: none; -webkit-mask-image: {NOTCH_MASK}; -webkit-mask-composite: source-in; mask-image: {NOTCH_MASK}; mask-composite: intersect;"
						>
							<div
								class={cn(
									'flex flex-col items-center justify-center gap-1 rounded-t-2xl px-5 text-center',
									won ? 'bg-primary/10' : 'bg-rose-500/10'
								)}
								style="height: {TEAR}px;"
							>
								<div class={game.reduce ? undefined : 'beui-ticket-chunk'} style="animation-delay: 0.05s;">
									<p
										class={cn(
											'text-xs font-medium tracking-wide uppercase',
											won ? PRIMARY_TEXT : 'text-rose-700 dark:text-rose-400'
										)}
									>
										{game.text(won ? 'stateCashedOut' : 'stateCrashed')}
									</p>
								</div>
								<div class={game.reduce ? undefined : 'beui-ticket-chunk'} style="animation-delay: 0.1s;">
									<p class={cn('text-3xl font-semibold', !won && 'text-muted-foreground line-through decoration-2')}>
										{#if won}
											<NumberTicker
												value={game.cashed ?? 1}
												decimals={2}
												format={(value: number) => formatMultiplier(value).slice(0, -1)}
												suffix="×"
												startOnView={false}
												duration={0.6}
												stagger={0.05}
											/>
										{:else}
											<span class="tabular-nums">{formatMultiplier(game.multiplier)}</span>
										{/if}
									</p>
								</div>
							</div>
							<div aria-hidden="true" class="mx-4 border-t-2 border-dashed border-border"></div>
							<div class="flex items-center gap-4 px-5 pt-4 pb-5">
								<div class={cn('flex-1', game.reduce ? undefined : 'beui-ticket-chunk')} style="animation-delay: 0.18s;">
									<dl class="grid gap-1.5 text-xs">
										{@render ticketRow(game.text('crashedAt'), formatMultiplier(game.multiplier))}
										{@render ticketRow(game.text('flight'), game.text('seconds', { seconds: game.t.toFixed(1) }))}
										{#if won && game.fair}
											{@render ticketRow(
												game.text('oddsBeaten'),
												game.text('odds', { odds: formatMultiplier(game.cashed ?? 1).slice(0, -1) })
											)}
										{:else if won}
											{@render ticketRow(game.text('leftAt'), formatMultiplier(game.cashed ?? 1))}
										{:else}
											{@render ticketRow(
												game.text('autoTarget'),
												game.roundAuto === null ? game.text('autoOff') : formatShort(game.roundAuto)
											)}
										{/if}
									</dl>
								</div>
								{#if miniature}
									<div class={cn('@max-[15rem]:hidden', game.reduce ? undefined : 'beui-ticket-chunk')} style="animation-delay: 0.24s;">
										{@render miniature({
											crash: game.multiplier,
											cashed: game.cashed,
											cashedT: game.cashedT,
											target: won ? null : game.roundAuto,
											reduce: game.reduce
										})}
									</div>
								{/if}
							</div>
						</div>
					</div>
				</div>
			{/if}
		</div>
		<div class="flex items-center gap-2">
			<Select
				value={game.auto === null ? 'off' : String(game.auto)}
				onValueChange={game.setAuto}
				disabled={game.running || game.starting}
				class="w-32 shrink-0"
			>
				<SelectTrigger class="h-10 tabular-nums">
					<span class="flex items-baseline gap-1.5">
						<span class="text-xs text-muted-foreground">{game.text('auto')}</span>
						<SelectValue placeholder={game.auto === null ? game.text('autoOff') : formatShort(game.auto)} />
					</span>
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="off">{game.text('autoOff')}</SelectItem>
					{#each game.autoOptions as step (step)}
						<SelectItem value={String(step)}>{formatShort(step)}</SelectItem>
					{/each}
				</SelectContent>
			</Select>

			<Button
				bind:element={mainEl}
				class="relative h-10 flex-1 overflow-hidden rounded-full tabular-nums aria-disabled:cursor-wait aria-disabled:opacity-60 aria-disabled:hover:bg-primary"
				aria-disabled={game.actionBusy || undefined}
				aria-busy={game.starting || undefined}
				pressScale={game.actionBusy ? 1 : 0.96}
				onclick={game.act}
				onkeydown={(event: KeyboardEvent) => {
					// A held Enter repeats clicks; it would cash out, skip and start rounds on its own.
					if (event.repeat && event.key === 'Enter') event.preventDefault();
				}}
			>
				{game.actionLabel}
				{#if game.running && game.target !== null}
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left bg-primary-foreground/45"
						style="transform: scaleX({Math.min(1, Math.log(growth(game.t)) / Math.log(game.target)).toFixed(4)});"
					></span>
				{/if}
			</Button>
		</div>
	</div>
	<p aria-live="polite" class="sr-only">{game.announcement}</p>
</section>

<style>
	.beui-mult-shake {
		animation: beui-mult-shake 0.3s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.beui-mult-pulse {
		animation: beui-mult-pulse 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	.beui-mult-final {
		animation: beui-mult-final 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-mult-fade {
		animation: beui-mult-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-status-pop {
		animation: beui-status-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-status-rise {
		animation: beui-status-rise 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-status-fade {
		animation: beui-mult-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-fade {
		animation: beui-ticket-fade 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-fade-out {
		animation: beui-ticket-fade-out 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-in {
		animation: beui-ticket-in 0.4s cubic-bezier(0.34, 1.3, 0.64, 1) both;
	}
	.beui-ticket-out {
		animation: beui-ticket-out 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-ticket-chunk {
		animation: beui-ticket-chunk 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-mult-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-6px);
		}
		40% {
			transform: translateX(6px);
		}
		60% {
			transform: translateX(-3px);
		}
		80% {
			transform: translateX(3px);
		}
	}
	@keyframes beui-mult-pulse {
		from {
			transform: scale(1.08);
		}
		60% {
			transform: scale(0.99);
		}
		to {
			transform: scale(1);
		}
	}
	@keyframes beui-mult-final {
		from {
			opacity: 0;
			transform: scale(0.96);
			filter: blur(4px);
		}
		to {
			opacity: 1;
			transform: scale(1);
			filter: blur(0);
		}
	}
	@keyframes beui-mult-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-status-pop {
		from {
			opacity: 0;
			transform: scale(0.96);
			filter: blur(4px);
		}
		to {
			opacity: 1;
			transform: scale(1);
			filter: blur(0);
		}
	}
	@keyframes beui-status-rise {
		from {
			opacity: 0;
			transform: translateY(4px);
			filter: blur(4px);
		}
		to {
			opacity: 1;
			transform: none;
			filter: blur(0);
		}
	}
	@keyframes beui-ticket-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes beui-ticket-fade-out {
		to {
			opacity: 0;
		}
	}
	@keyframes beui-ticket-in {
		from {
			opacity: 0;
			transform: translateY(16px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes beui-ticket-out {
		to {
			opacity: 0;
			transform: translateY(8px) scale(0.98);
		}
	}
	@keyframes beui-ticket-chunk {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
