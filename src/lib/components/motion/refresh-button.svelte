<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const refreshButtonMessages = {
		refresh: 'Refresh',
		refreshing: 'Refreshing',
		updated: 'Updated'
	};

	export type RefreshButtonMessages = typeof refreshButtonMessages;

	type Phase = 'idle' | 'refreshing' | 'settling' | 'updated';
	type IconKind = 'arrows' | 'updated';

	export interface RefreshButtonProps
		extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'onchange'> {
		/** Runs the refresh. Return a promise to keep spinning until it settles. */
		onRefresh?: () => unknown;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<RefreshButtonMessages>;
		/** Play a tap on refresh and a crisp select once updated. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	// Spins at least this long, so a quick refresh still reads as one.
	const REFRESHING_MS = 1100;
	const UPDATED_MS = 1600;
	// A short pull back before it goes, like winding a cord.
	const WIND_ANGLE = -40;
	const WIND_MS = 180;
	// The first turn speeds up from rest; after that it turns evenly.
	const SPIN_UP_MS = 500;
	const TURN_MS = 600;
	// The spin coasts to a stop and lands upright.
	const SETTLE_MS = 650;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_IN_CSS, EASE_OUT_CSS } from '../../ease-css';
	import { cubicBezier, easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { selectSound } from '../../sounds/select';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);
	const linear = (t: number) => t;

	type Layer = {
		kind: IconKind;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		onRefresh,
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
	}: RefreshButtonProps = $props();

	const t = useMessages('RefreshButton', refreshButtonMessages, () => labels);
	const playStart = useSound(tapSound, { enabled: () => sound });
	const playUpdated = useSound(selectSound, { enabled: () => sound });
	const reduce = useReducedMotion();

	let phase = $state<Phase>('idle');
	const rotate = new Tween(0, { duration: 0 });

	// Driven from the phase, so a re-render never restarts the spin.
	$effect(() => {
		if (phase === 'refreshing' && !reduce.current) {
			let cancelled = false;
			const run = async () => {
				await rotate.set(WIND_ANGLE, { duration: WIND_MS, easing: easeOut });
				if (cancelled) return;
				await rotate.set(360, { duration: SPIN_UP_MS, easing: easeIn });
				if (cancelled) return;
				while (!cancelled) {
					await rotate.set(untrack(() => rotate.current) + 360, {
						duration: TURN_MS,
						easing: linear
					});
				}
			};
			void run();
			return () => {
				cancelled = true;
			};
		}
		if (phase === 'settling') {
			if (reduce.current) {
				phase = 'updated';
				return;
			}
			let cancelled = false;
			// At least half a turn more, so the stop always reads as coasting.
			const target = Math.ceil((untrack(() => rotate.current) + 180) / 360) * 360;
			void rotate
				.set(target, { duration: SETTLE_MS, easing: easeOut })
				.then(() => {
					if (!cancelled) phase = 'updated';
				});
			return () => {
				cancelled = true;
			};
		}
		if (phase === 'updated') {
			playUpdated();
			const id = setTimeout(() => {
				void rotate.set(0, { duration: 0 });
				phase = 'idle';
			}, UPDATED_MS);
			return () => clearTimeout(id);
		}
	});

	async function refresh() {
		phase = 'refreshing';
		const startedAt = Date.now();
		try {
			await onRefresh?.();
		} catch {
			phase = 'idle';
			return;
		}
		const wait = Math.max(0, REFRESHING_MS - (Date.now() - startedAt));
		setTimeout(() => (phase = 'settling'), wait);
	}

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	// Icon layers: the arrows crossfade to the check for Updated, and back.
	let layers = $state<Layer[]>([]);
	let started = false;
	$effect(() => {
		const kind: IconKind = phase === 'updated' ? 'updated' : 'arrows';
		untrack(() => {
			if (layers.some((l) => l.kind === kind && !l.exiting)) {
				started = true;
				return;
			}
			const layer: Layer = {
				kind,
				progress: new Spring(started && !reduce.current ? 0 : 1, pressOpts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 140, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 165);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (reduce.current) layer.progress.set(1, { instant: true });
			else layer.progress.target = 1;
		});
	});

	function layerStyle(layer: Layer): string {
		const from = layer.kind === 'updated' ? 0.5 : 0.6;
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: scale(${1 - 0.4 * q});`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: scale(${from + (1 - from) * p});`;
	}

	// Press feedback while idle.
	const pressScale = new Spring(1, pressOpts);
	let pressed = $state(false);
	$effect(() => {
		pressScale.target =
			pressed && !reduce.current && phase === 'idle' && !disabled ? 0.95 : 1;
	});

	const working = $derived(phase === 'refreshing' && !reduce.current);
	const label = $derived(
		phase === 'idle' ? t('refresh') : phase === 'updated' ? t('updated') : t('refreshing')
	);
</script>

<button
	bind:this={element}
	type="button"
	{disabled}
	aria-busy={phase === 'refreshing' || phase === 'settling' || undefined}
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
		void refresh();
	}}
	class={cn(
		'inline-flex h-9 items-center rounded-full border pr-2.5 pl-3 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		phase === 'idle' && 'border-border text-foreground hover:bg-muted/60',
		phase === 'updated' && 'border-primary/30 bg-primary/10 text-primary',
		(phase === 'refreshing' || phase === 'settling') &&
			'border-border text-muted-foreground',
		className
	)}
	style="transform: scale({pressScale.current});"
	{...rest}
>
	<span class="relative inline-flex size-4 shrink-0">
		{#each layers as layer (layer)}
			<span class="absolute inset-0" style={layerStyle(layer)}>
				{#if layer.kind === 'updated'}
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
						class="absolute inset-0 size-4"
					>
						<path
							d="M4.5 12.5l5 5L19.5 7"
							pathLength="1"
							class={reduce.current ? undefined : 'refresh-draw'}
						/>
					</svg>
				{:else}
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
						class="absolute inset-0 size-4"
						style="transform: rotate({rotate.current}deg);"
					>
						<path
							d="M21 12a9 9 0 1 1-2.64-6.36L21 8"
							pathLength="1"
							class={working ? 'refresh-breathe' : undefined}
						/>
						<!-- The arrowhead tucks away while it spins and clicks back in at the end. -->
						<path
							d="M21 3v5h-5"
							style="transform-box: fill-box; transform-origin: 100% 100%; opacity: {working
								? 0
								: 1}; transform: scale({working ? 0.4 : 1}); transition: opacity {working
								? `140ms ${EASE_IN_CSS} 180ms`
								: `160ms ${EASE_OUT_CSS} 300ms`}, transform {working
								? `140ms ${EASE_IN_CSS} 180ms`
								: `300ms ${EASE_OUT_CSS} 300ms`};"
						/>
					</svg>
				{/if}
			</span>
		{/each}
	</span>
	<span class="px-1.5">
		<ActionSwapText value={label} text={label} animation="roll" />
	</span>
</button>

<style>
	.refresh-breathe {
		animation: beui-refresh-breathe 1.1s cubic-bezier(0.77, 0, 0.175, 1) 0.18s infinite;
	}
	@keyframes beui-refresh-breathe {
		0% {
			stroke-dasharray: 0.9 0.1;
		}
		50% {
			stroke-dasharray: 0.3 0.7;
		}
		100% {
			stroke-dasharray: 0.9 0.1;
		}
	}
	.refresh-draw {
		stroke-dasharray: 1;
		animation: beui-refresh-draw 0.28s cubic-bezier(0.16, 1, 0.3, 1) 0.06s both;
	}
	@keyframes beui-refresh-draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.refresh-breathe,
		.refresh-draw {
			animation: none;
		}
	}
</style>
