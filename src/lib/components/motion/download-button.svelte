<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const downloadButtonMessages = {
		download: 'Download',
		downloading: 'Downloading',
		downloaded: 'Downloaded',
		progress: 'Download progress'
	};

	export type DownloadButtonMessages = typeof downloadButtonMessages;

	type Phase = 'idle' | 'downloading' | 'done';

	export interface DownloadButtonProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'onchange'> {
		/**
		 * Runs the download. Call `report` with progress from 0 to 1 to move the
		 * fill; return a promise to finish when it settles. Without it the fill
		 * runs on its own, as a demo.
		 */
		onDownload?: (report: (progress: number) => void) => unknown;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<DownloadButtonMessages>;
		/** Play a tap on start and a success chime when done. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// The pill, and the round badge it folds into when the download is done.
	const WIDE = 192;
	const ROUND = 40;
	// The badge holds this long before it opens back into the button.
	const DONE_MS = 1300;
	// Without onDownload, the fill runs over this long.
	const DEMO_MS = 2400;
	// One stripe period is 16px: the stripe layer slides that far per loop.
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_GLIDE, SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { successSound } from '../../sounds/success';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

	let {
		onDownload,
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		disabled = false,
		onclick,
		onpointerdown,
		onpointerup,
		onpointerleave,
		onpointercancel,
		...rest
	}: DownloadButtonProps = $props();

	const t = useMessages('DownloadButton', downloadButtonMessages, () => labels);
	const playStart = useSound(tapSound, { enabled: () => sound });
	const playDone = useSound(successSound, { enabled: () => sound });
	const reduce = useReducedMotion();

	let phase = $state<Phase>('idle');
	let percent = $state(0);
	let targetValue = $state(0);

	// Progress drives one value; a critically damped spring smooths uneven
	// reports into a steady sweep, and the clip and the edge both read it.
	const smooth = new Spring(0, {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	});
	$effect(() => {
		if (reduce.current) void smooth.set(targetValue, { instant: true });
		else smooth.target = targetValue;
	});
	const progress = $derived(Math.min(1, Math.max(0, smooth.current)));

	const fillOpacity = new Tween(0, { duration: 300, easing: easeOut });
	// Demo run (no `onDownload`): eased here, reported like a real download.
	const demo = new Tween(0, { duration: DEMO_MS, easing: easeInOut });
	let demoRunning = $state(false);

	$effect(() => {
		if (demoRunning && phase === 'downloading') report(demo.current);
	});

	const width = new Spring(WIDE, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		const next = phase === 'done' ? ROUND : WIDE;
		if (reduce.current) void width.set(next, { instant: true });
		else width.target = next;
	});

	// The badge check pops in a beat after the pill has folded.
	const checkScale = new Spring(0.4, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		if (phase !== 'done') return;
		checkScale.set(0.4, { instant: true });
		const id = setTimeout(
			() => checkScale.set(1, { instant: reduce.current }),
			reduce.current ? 0 : 180
		);
		return () => clearTimeout(id);
	});
	const checkOpacity = new Tween(0, { duration: 160, easing: easeOut });
	$effect(() => {
		void checkOpacity.set(phase === 'done' ? 1 : 0, {
			duration: reduce.current ? 0 : 160,
			delay: phase === 'done' && !reduce.current ? 160 : 0
		});
	});

	// Press feedback while idle.
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target =
			pressed && !reduce.current && phase === 'idle' && !disabled ? 0.96 : 1;
	});

	let drainGeneration = 0;

	function report(value: number) {
		const clamped = Math.min(1, Math.max(0, value));
		targetValue = clamped;
		percent = Math.round(clamped * 100);
	}

	function reset() {
		targetValue = 0;
		void smooth.set(0, { instant: true });
		percent = 0;
	}

	// Done: hold the badge, then open back into the button as the colour
	// drains, and reset the fill under it once it is gone.
	$effect(() => {
		if (phase !== 'done') return;
		const gen = drainGeneration;
		const id = setTimeout(() => {
			phase = 'idle';
			const drain = fillOpacity.set(0, {
				duration: reduce.current ? 0 : 300,
				easing: easeOut
			});
			void drain.then(() => {
				if (drainGeneration !== gen) return;
				reset();
			});
		}, DONE_MS);
		return () => clearTimeout(id);
	});

	async function start() {
		// A press during the drain stops it, so it cannot pull the new fill to 0.
		drainGeneration++;
		demoRunning = false;
		reset();
		void fillOpacity.set(1, { duration: 0 });
		phase = 'downloading';
		try {
			if (onDownload) {
				await onDownload(report);
			} else {
				demo.set(0, { duration: 0 });
				demoRunning = true;
				await demo.set(1, { duration: DEMO_MS, easing: easeInOut });
				demoRunning = false;
			}
		} catch {
			demoRunning = false;
			void fillOpacity.set(0, { duration: 0 });
			reset();
			phase = 'idle';
			return;
		}
		report(1);
		playDone();
		phase = 'done';
	}

	const done = $derived(phase === 'done');
	const label = $derived(
		phase === 'idle' ? t('download') : phase === 'downloading' ? t('downloading') : t('downloaded')
	);
</script>

{#snippet content(onFill: boolean)}
	<!-- The content is drawn twice, identically: in ink on the button, and in
		white on the fill, clipped to the progress. Where the fill has reached,
		you see the white copy. -->
	<span
		aria-hidden={onFill || undefined}
		class="flex items-center justify-center gap-2 whitespace-nowrap"
		style="opacity: {done ? 0 : 1}; transform: scale({done && !reduce.current ? 0.9 : 1}); transition: opacity 160ms {EASE_OUT_CSS} {done ? 0 : 120}ms, transform 160ms {EASE_OUT_CSS} {done ? 0 : 120}ms;"
	>
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class="size-4 shrink-0 overflow-hidden"
		>
			<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
			{#if phase === 'downloading' && !reduce.current}
				<g class="download-drop">
					<path d="M12 3v11" />
					<path d="M7.5 9.5L12 14l4.5-4.5" />
				</g>
			{:else}
				<g>
					<path d="M12 3v11" />
					<path d="M7.5 9.5L12 14l4.5-4.5" />
				</g>
			{/if}
		</svg>
		<span class="inline-flex items-center gap-1">
			<ActionSwapText value={label} text={label} animation="roll" />
			{#if phase === 'downloading'}
				<!-- A fixed slot, so the label never shifts as the number grows. -->
				<span
					class="inline-block w-[4ch] text-left tabular-nums"
					style="transition: opacity 160ms {EASE_OUT_CSS};"
				>
					{percent}%
				</span>
			{/if}
		</span>
	</span>
{/snippet}

<button
	bind:this={element}
	type="button"
	{disabled}
	aria-busy={phase === 'downloading' || undefined}
	aria-label={done ? t('downloaded') : undefined}
	onpointerdown={(e) => {
		pressed = true;
		onpointerdown?.(e);
	}}
	onpointerup={(e) => {
		pressed = false;
		onpointerup?.(e);
	}}
	onpointerleave={(e) => {
		pressed = false;
		onpointerleave?.(e);
	}}
	onpointercancel={(e) => {
		pressed = false;
		onpointercancel?.(e);
	}}
	onclick={(event) => {
		onclick?.(event);
		if (event.defaultPrevented || phase !== 'idle') return;
		playStart();
		void start();
	}}
	class={cn(
		'relative isolate inline-flex h-10 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-sm font-medium text-foreground transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		phase === 'idle' && 'hover:bg-muted/60',
		className
	)}
	style="width: {reduce.current ? width.target : width.current}px; transform: scale({pressScale.current});"
	{...rest}
>
	{@render content(false)}

	<!-- The fill, clipped to the progress, with the white copy of the content on it. -->
	<span
		aria-hidden="true"
		class="absolute inset-0 flex items-center justify-center overflow-hidden bg-primary text-primary-foreground"
		style="clip-path: inset(0 {(1 - progress) * 100}% 0 0); opacity: {fillOpacity.current};"
	>
		<!-- Fine stripes drifting through the fill while it works. -->
		<span
			class="absolute inset-y-0 -right-4 -left-4 {phase === 'downloading' && !reduce.current
				? 'download-stripes'
				: ''}"
			style="background-image: repeating-linear-gradient(-45deg, transparent 0 6px, color-mix(in oklab, currentColor 12%, transparent) 6px 8px); opacity: {phase ===
			'downloading'
				? 1
				: 0}; transition: opacity 160ms {EASE_OUT_CSS};"
		></span>
		<!-- The bright leading edge, riding the front of the fill. -->
		<span
			class="absolute inset-0"
			style="transform: translateX({(progress - 1) * 100}%);"
		>
			<span
				class="absolute inset-y-0 right-0 w-10 bg-linear-to-r from-transparent to-white/30"
				style="opacity: {phase === 'downloading' ? 1 : 0}; transition: opacity 160ms {EASE_OUT_CSS};"
			></span>
		</span>
		<span class="relative">{@render content(true)}</span>
	</span>

	<!-- The badge's check, popping in once the pill has folded. -->
	{#if done}
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.75"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class="absolute inset-0 m-auto size-5 text-primary-foreground"
			style="opacity: {checkOpacity.current}; transform: scale({reduce.current
				? 1
				: checkScale.current});"
		>
			<path
				d="M4.5 12.5l5 5L19.5 7"
				pathLength="1"
				class={reduce.current ? undefined : 'download-draw'}
			/>
		</svg>
	{/if}

	{#if phase === 'downloading'}
		<span
			role="progressbar"
			aria-label={t('progress')}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={percent}
			class="sr-only"
		></span>
	{/if}
</button>
<span aria-live="polite" class="sr-only">
	{done ? t('downloaded') : ''}
</span>

<style>
	.download-drop {
		animation: beui-download-drop 0.9s cubic-bezier(0.55, 0, 1, 0.45) infinite;
	}
	@keyframes beui-download-drop {
		0% {
			transform: translateY(-12px);
			opacity: 0;
		}
		60% {
			transform: translateY(0);
			opacity: 1;
		}
		100% {
			transform: translateY(3px);
			opacity: 0;
		}
	}
	.download-stripes {
		animation: beui-download-stripes 0.7s linear infinite;
	}
	@keyframes beui-download-stripes {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-16px);
		}
	}
	.download-draw {
		stroke-dasharray: 1;
		animation: beui-download-draw 0.32s cubic-bezier(0.16, 1, 0.3, 1) 0.22s both;
	}
	@keyframes beui-download-draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.download-drop,
		.download-stripes,
		.download-draw {
			animation: none;
		}
	}
</style>
