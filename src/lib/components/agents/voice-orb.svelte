<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import { SPRING_GLIDE } from '../../ease';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const voiceOrbMessages = {
		unavailable: 'Orb rendering unavailable'
	};

	export type VoiceOrbMessages = typeof voiceOrbMessages;

	/**
	 * A live activity source: a plain number, or a reactive holder such as a
	 * Svelte `Tween`/`Spring` (`{ current }`), which avoids render loops.
	 */
	export type VoiceOrbActivity = number | { readonly current: number };

	export interface VoiceOrbProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Normalized activity, from 0 to 1. A `{ current }` holder avoids render loops. Default: 0 */
		activity?: VoiceOrbActivity;
		/** Optional caller-owned audio analyser. The component never requests a microphone. */
		analyser?: AnalyserNode | null;
		/** Base pigment, highlight and shadow, as #RGB or #RRGGBB hex colors. */
		colors?: readonly [string, string, string];
		/** Pause the material while keeping the current surface visible. Default: true */
		active?: boolean;
		/** Animation speed multiplier. Default: 1 */
		speed?: number;
		/** Called when WebGL rendering fails. */
		onError?: (error: Error) => void;
		/** Accessible name for the orb. Without one it is hidden from assistive tech. */
		'aria-label'?: string;
		/** Inline styles for the root element. */
		style?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<VoiceOrbMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const DEFAULT_COLORS = ['#e8754d', '#ffe0ac', '#346b52'] as const;
	const levelOf = (value: number) =>
		Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
	const readActivity = (value: VoiceOrbActivity | undefined) =>
		value === undefined ? 0 : typeof value === 'object' ? value.current : value;

	// svelte/motion's Spring has no mass: dividing stiffness and damping by it
	// keeps the same equation of motion (see lib/ease.ts).
	const GLIDE = {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	};
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { createOrbRenderer, type OrbFrame } from './voice-orb/renderer';

	let {
		activity = 0,
		analyser = null,
		colors = DEFAULT_COLORS,
		active = true,
		speed = 1,
		onError,
		'aria-label': label,
		style,
		labels,
		class: className,
		...rest
	}: VoiceOrbProps = $props();

	const t = useMessages('voiceOrb', voiceOrbMessages, () => labels);
	const reduce = useReducedMotion();

	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let errorState = $state<Error | null>(null);
	let renderer: ReturnType<typeof createOrbRenderer> | null = null;
	let sample: Uint8Array<ArrayBuffer> | null = null;
	let audioSource: AnalyserNode | null = null;

	const smooth = new Spring(0, GLIDE);

	function fail(failure: Error) {
		errorState = failure;
		onError?.(failure);
	}

	// The smoothed activity follows the prop (or a reactive holder) and the
	// orb repaints while it settles. With an analyser the read below drives
	// the spring from the microphone signal instead.
	$effect(() => {
		const reduced = reduce.current;
		const value =
			active && !reduced && !analyser ? levelOf(readActivity(activity)) : 0;
		if (reduced) void smooth.set(0, { instant: true });
		else if (!analyser) smooth.target = value;
		renderer?.requestDraw();
	});

	$effect(() => {
		void smooth.current;
		renderer?.requestDraw();
	});

	$effect(() => {
		const element = canvasEl;
		if (!element || errorState) return;
		const read = (): OrbFrame => {
			const reduced = reduce.current;
			if (analyser && active && !reduced) {
				if (audioSource !== analyser || sample?.length !== analyser.fftSize) {
					audioSource = analyser;
					sample = new Uint8Array(new ArrayBuffer(analyser.fftSize));
				}
				if (sample) {
					analyser.getByteTimeDomainData(sample);
					let sum = 0;
					for (const byte of sample) sum += ((byte - 128) / 128) ** 2;
					smooth.target = levelOf(Math.sqrt(sum / sample.length) * 3);
				}
			}
			return {
				activity: active && !reduced ? levelOf(smooth.current) : 0,
				colors,
				speed: Number.isFinite(speed) ? Math.max(0, speed) : 1,
				animated: active && !reduced && (speed > 0 || !!analyser)
			};
		};
		try {
			renderer = createOrbRenderer(element, read, fail);
		} catch (failure) {
			fail(failure instanceof Error ? failure : new Error(String(failure)));
			return;
		}
		return () => {
			renderer?.dispose();
			renderer = null;
		};
	});

	const transform = $derived.by(() => {
		const value = smooth.current;
		return `translate3d(0, ${-value * 2}px, 0) scale(${1 + value * 0.04}, ${1 - value * 0.018})`;
	});
</script>

<div
	{...rest}
	role="img"
	aria-label={label}
	aria-hidden={label ? undefined : true}
	data-slot="voice-orb"
	data-render-state={errorState ? 'error' : 'ready'}
	class={cn('relative aspect-square w-64 shrink-0', className)}
	{style}
>
	{#if errorState}
		<div
			class="flex size-full items-center justify-center rounded-full border border-border bg-card p-8 text-center text-xs text-muted-foreground"
		>
			{t('unavailable')}
		</div>
	{:else}
		<div class="size-full" style="transform: {reduce.current ? 'none' : transform};">
			<canvas bind:this={canvasEl} class="block size-full"></canvas>
		</div>
	{/if}
</div>
