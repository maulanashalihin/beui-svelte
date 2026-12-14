<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import { easeOut } from '../../easing';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const voiceNoteMessages = {
		record: 'Record voice note',
		send: 'Send voice note',
		discard: 'Discard recording',
		recording: 'Recording',
		sent: 'Voice note sent'
	};

	export type VoiceNoteMessages = typeof voiceNoteMessages;

	export interface VoiceNoteProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Live input level from 0 to 1 while recording, as a number or a `{ current }` holder. Without it the waveform idles softly. */
		level?: number | { readonly current: number };
		/** Called when recording starts. Start your recorder here; the component never opens the microphone. */
		onRecordStart?: () => void;
		/** Called when the recording is thrown away, from the discard button or Escape. */
		onDiscard?: () => void;
		/** Called with the recording's length in ms when it is sent. */
		onSend?: (durationMs: number) => void;
		/** Stops recording and sends once it reaches this length, in seconds. Default: no limit */
		maxDuration?: number;
		/** Blocks starting a recording. Default: false */
		disabled?: boolean;
		/** Inline styles for the root element. */
		style?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<VoiceNoteMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Half the control's height: the mic's radius, and the bar's end caps.
	const RADIUS = 20;
	// Enough to fill a wide bar; the oldest fade out at the left.
	const BARS = 56;
	const SAMPLE_MS = 90;
	// One bar's width plus the gap after it, in px: how far the strip moves per sample.
	const BAR_STEP = 5;
	// How far each sample moves toward the new level (0–1); lower is smoother.
	const SMOOTHING = 0.6;
	const SENT_MS = 1200;
	// Room (px) on each side for the open bounce to overshoot into: the bar rests
	// this far inside a frame that is wider than the control.
	const OVERSHOOT = 16;

	type Sample = { id: number; value: number };

	function emptyWave(): Sample[] {
		return Array.from({ length: BARS }, (_, id) => ({ id, value: 0 }));
	}

	function clock(ms: number) {
		const seconds = Math.floor(ms / 1000);
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}

	// The newest bar grows to its height as it arrives.
	function barGrow(_node: Element, params: { to: number; active: boolean }) {
		if (!params.active || params.to <= 0.12) return { duration: 0, css: (_t: number) => `` };
		return {
			duration: 140,
			easing: easeOut,
			css: (t: number) => `transform: scaleY(${0.12 + (params.to - 0.12) * t});`
		};
	}
</script>

<script lang="ts">
	import { ArrowUp, Check, Mic, Trash2 } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { cubicBezier } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import IconSwap from './icon-swap.svelte';

	let {
		level,
		onRecordStart,
		onDiscard,
		onSend,
		maxDuration,
		disabled = false,
		labels,
		class: className,
		style,
		...rest
	}: VoiceNoteProps = $props();

	const t = useMessages('voiceNote', voiceNoteMessages, () => labels);
	const reduce = useReducedMotion();

	let recording = $state(false);
	// The bar stays mounted while it folds away, after recording has stopped.
	let barShown = $state(false);
	let sent = $state(false);
	let elapsedMs = $state(0);
	// Each sample keeps its id for life, so its bar keeps its height and moves
	// with the strip instead of taking on its neighbour's height every tick.
	let samples = $state<Sample[]>(emptyWave());
	let sampleId = BARS;
	let smoothed = 0;
	let startedAt = 0;
	let morphGen = 0;
	let wasShown = false;

	let rootEl = $state<HTMLDivElement | null>(null);
	let micBtnEl = $state<HTMLButtonElement | null>(null);
	let sendBtnEl = $state<HTMLButtonElement | null>(null);

	// The strip slides left by one bar per sample, linearly, so the waveform
	// scrolls continuously rather than stepping.
	const scroll = new Tween(0);
	// How far (px) the bar is clipped in from each side. At half the width less
	// the radius it is exactly the mic's circle; at 0 it is the full bar. One
	// tween drives it, so the bar opens to both sides at once.
	const insetTween = new Tween(10000);
	// A visible bounce both ways, local because only this morph wants it. The
	// overshoot easing stands in for React's duration-based bounce springs.
	const openEase = cubicBezier(0.34, 1.4, 0.64, 1);
	const closeEase = cubicBezier(0.34, 1.25, 0.64, 1);

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const micScale = new Spring(1, pressOpts);
	const discardScale = new Spring(1, pressOpts);
	const sendScale = new Spring(1, pressOpts);

	function press(spring: Spring<number>, down: boolean) {
		spring.target = down && !reduce.current ? 0.95 : 1;
	}

	// The frame is OVERSHOOT wider than the control on each side: open rests at
	// OVERSHOOT, and closed is the mic's circle in the middle.
	function closedInset() {
		return Math.max(0, (rootEl?.offsetWidth ?? 0) / 2 + OVERSHOOT - RADIUS);
	}

	function start() {
		if (disabled || recording) return;
		const prevShown = barShown;
		startedAt = performance.now();
		elapsedMs = 0;
		samples = emptyWave();
		sampleId = BARS;
		smoothed = 0;
		sent = false;
		recording = true;
		barShown = true;
		onRecordStart?.();
		morphGen++;
		if (reduce.current) {
			void insetTween.set(OVERSHOOT, { duration: 0 });
		} else {
			if (!prevShown) void insetTween.set(closedInset(), { duration: 0 });
			void insetTween.set(OVERSHOOT, { duration: 550, easing: openEase });
		}
	}

	function fold() {
		morphGen++;
		if (reduce.current) {
			void insetTween.set(closedInset(), { duration: 0 });
			barShown = false;
			return;
		}
		const gen = morphGen;
		void insetTween
			.set(closedInset(), { duration: 500, easing: closeEase })
			.then(() => {
				if (gen === morphGen) barShown = false;
			});
	}

	function stop(send: boolean) {
		if (!recording) return;
		recording = false;
		fold();
		if (send) {
			onSend?.(performance.now() - startedAt);
			sent = true;
		} else {
			onDiscard?.();
		}
	}

	// Sample the level into a rolling waveform and run the timer.
	$effect(() => {
		if (!recording) return;
		void reduce.current;
		const timer = window.setInterval(() => {
			const raw =
				level === undefined
					? 0.12 + Math.random() * 0.14
					: typeof level === 'object'
						? level.current
						: level;
			// A little smoothing, so neighbouring bars rise and fall together
			// instead of spiking.
			smoothed += (Math.max(0, Math.min(1, raw)) - smoothed) * SMOOTHING;
			const id = sampleId++;
			samples = [...samples.slice(1), { id, value: smoothed }];
			// The new bar pushes the strip left by one slot: start it one slot to
			// the right and slide it home over the next sample's time.
			if (!reduce.current) {
				void scroll.set(BAR_STEP, { duration: 0 });
				void scroll.set(0, { duration: SAMPLE_MS, easing: (v: number) => v });
			}
			const now = performance.now() - startedAt;
			elapsedMs = now;
			// Reaching the limit sends, exactly as the send button would.
			if (maxDuration !== undefined && now >= maxDuration * 1000) stop(true);
		}, SAMPLE_MS);
		return () => window.clearInterval(timer);
	});

	// Focus follows the control that took the mic's place, and comes back.
	$effect(() => {
		if (recording) sendBtnEl?.focus({ preventScroll: true });
	});
	$effect(() => {
		const shown = barShown;
		if (wasShown && !shown) micBtnEl?.focus({ preventScroll: true });
		wasShown = shown;
	});

	$effect(() => {
		if (!sent) return;
		const timer = window.setTimeout(() => (sent = false), SENT_MS);
		return () => window.clearTimeout(timer);
	});

	function onBarKeyDown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		stop(false);
	}
</script>

{#snippet recordTip()}
	{t('record')}
{/snippet}
{#snippet discardTip()}
	{t('discard')}
{/snippet}
{#snippet sendTip()}
	{t('send')}
{/snippet}

<div
	bind:this={rootEl}
	data-state={recording ? 'recording' : sent ? 'sent' : 'idle'}
	class={cn('relative flex h-10 w-full justify-center', className)}
	{style}
	{...rest}
>
	<span aria-live="polite" class="sr-only">
		{recording ? t('recording') : sent ? t('sent') : ''}
	</span>

	<Tooltip content={barShown ? undefined : recordTip} side="top">
		<button
			bind:this={micBtnEl}
			type="button"
			aria-label={t('record')}
			{disabled}
			inert={barShown}
			style="opacity: {barShown ? 0 : 1}; transform: scale({micScale.current});"
			onclick={start}
			onpointerdown={() => press(micScale, true)}
			onpointerup={() => press(micScale, false)}
			onpointerleave={() => press(micScale, false)}
			onpointercancel={() => press(micScale, false)}
			class={cn(
				'grid size-10 shrink-0 place-items-center rounded-full border border-border bg-background text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
				sent && 'text-emerald-500 hover:text-emerald-500'
			)}
		>
			<IconSwap id={sent ? 'sent' : 'mic'}>
				{#if sent}
					<Check class="size-4" />
				{:else}
					<Mic class="size-4" />
				{/if}
			</IconSwap>
		</button>
	</Tooltip>

	{#if barShown}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			inert={!recording}
			onkeydown={onBarKeyDown}
			style="clip-path: inset(0 {insetTween.current}px round {RADIUS}px); border-radius: {RADIUS}px; opacity: {reduce.current && !recording ? 0 : 1};"
			class="absolute inset-y-0 -inset-x-4 bg-border p-px transition-opacity duration-150"
		>
			<div
				style="clip-path: inset(0 {insetTween.current}px round {RADIUS - 1}px); border-radius: {RADIUS - 1}px;"
				class="relative size-full bg-background"
			>
				<!-- Folding, the bar becomes the mic: its icon fades in at the centre. -->
				<span
					aria-hidden="true"
					style="opacity: {recording ? 0 : 1}; transition: opacity {recording ? 100 : 160}ms {EASE_OUT_CSS} {recording ? 0 : 60}ms;"
					class={cn(
						'pointer-events-none absolute inset-0 grid place-items-center',
						sent ? 'text-emerald-500' : 'text-muted-foreground'
					)}
				>
					{#if sent}
						<Check class="size-4" />
					{:else}
						<Mic class="size-4" />
					{/if}
				</span>
				<div
					style="opacity: {recording ? 1 : 0}; transition: opacity {recording ? 200 : 100}ms {EASE_OUT_CSS} {recording ? 80 : 0}ms;"
					class="flex size-full items-center gap-2 px-[19px]"
				>
					<Tooltip content={discardTip} side="top">
						<button
							type="button"
							aria-label={t('discard')}
							style="transform: scale({discardScale.current});"
							onclick={() => stop(false)}
							onpointerdown={() => press(discardScale, true)}
							onpointerup={() => press(discardScale, false)}
							onpointerleave={() => press(discardScale, false)}
							onpointercancel={() => press(discardScale, false)}
							class="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-rose-500 focus-visible:ring-2 focus-visible:ring-ring"
						>
							<Trash2 class="size-4" />
						</button>
					</Tooltip>

					<span
						aria-hidden="true"
						class="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-foreground"
					>
						<span
							class={cn('size-1.5 rounded-full bg-rose-500', !reduce.current && 'beui-voice-dot')}
						></span>
						{clock(elapsedMs)}
					</span>

					<!-- Newest sample on the right. The strip scrolls left as a whole
					     and each bar keeps its height; only the newest bar grows in. -->
					<span
						aria-hidden="true"
						class="flex h-6 min-w-0 flex-1 items-center justify-end overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_28px)]"
					>
						<span
							style="transform: translateX({scroll.current}px);"
							class="flex h-full shrink-0 items-center gap-[2px]"
						>
							{#each samples as sample (sample.id)}
								<span
									in:barGrow={{
										to: Math.max(0.12, sample.value),
										active: sample.id >= BARS && !reduce.current
									}}
									style="transform: scaleY({Math.max(0.12, sample.value)});"
									class="h-full w-[3px] shrink-0 origin-center rounded-full bg-foreground/70"
								></span>
							{/each}
						</span>
					</span>

					<Tooltip content={sendTip} side="top">
						<button
							bind:this={sendBtnEl}
							type="button"
							aria-label={t('send')}
							style="transform: scale({sendScale.current});"
							onclick={() => stop(true)}
							onpointerdown={() => press(sendScale, true)}
							onpointerup={() => press(sendScale, false)}
							onpointerleave={() => press(sendScale, false)}
							onpointercancel={() => press(sendScale, false)}
							class="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
						>
							<ArrowUp class="size-4" />
						</button>
					</Tooltip>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.beui-voice-dot {
		animation: beui-voice-dot 1.2s ease-in-out infinite;
	}
	@keyframes beui-voice-dot {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.35;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.beui-voice-dot {
			animation: none;
		}
	}
</style>
