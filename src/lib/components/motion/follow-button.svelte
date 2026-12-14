<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const followButtonMessages = {
		follow: 'Follow',
		following: 'Following',
		unfollow: 'Unfollow',
		followName: 'Follow {name}'
	};

	export type FollowButtonMessages = typeof followButtonMessages;

	export interface FollowButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the user is following, for controlled use (`bind:following`). */
		following?: boolean;
		/** Whether it starts in the following state when uncontrolled. Default: false */
		defaultFollowing?: boolean;
		/** Called with the new state when the button is clicked. */
		onFollowingChange?: (following: boolean) => void;
		/** Who is being followed, for the accessible name ("Follow {name}"). */
		name?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<FollowButtonMessages>;
		/** Play a crisp select on follow, lower on unfollow. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	type Phase = 'loading' | 'confirm';
	type Face = Phase | 'follow' | 'following' | 'unfollow';
	type GlyphName = 'plus' | 'check' | 'cross';
	type Pt = [number, number];
	type GlyphPath = [Pt, Pt];

	// Every glyph is two strokes with the same commands (M, L), so any one
	// morphs into any other: plus → check on follow, check → × on unfollow.
	const GLYPHS: Record<GlyphName, [GlyphPath, GlyphPath]> = {
		plus: [
			[
				[12, 5],
				[12, 19]
			],
			[
				[5, 12],
				[19, 12]
			]
		],
		check: [
			[
				[5, 12.5],
				[9.5, 17]
			],
			[
				[9.5, 17],
				[19, 7]
			]
		],
		cross: [
			[
				[7, 7],
				[17, 17]
			],
			[
				[17, 7],
				[7, 17]
			]
		]
	};

	// The circle spins for a beat, as if the follow is being sent, then holds
	// its check just long enough to read before opening into Following.
	const LOADING_MS = 700;
	const CONFIRM_MS = 480;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';
	import TextMorph from './text-morph.svelte';

	type FaceLayer = {
		key: 'spinner' | 'mark';
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	let {
		defaultFollowing = false,
		following = $bindable(untrack(() => defaultFollowing)),
		onFollowingChange,
		name,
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
		onpointerenter,
		...rest
	}: FollowButtonProps = $props();

	const t = useMessages('FollowButton', followButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const play = useSound(selectSound, { enabled: () => sound });

	let hovered = $state(false);
	// A fresh follow reads Following until the pointer leaves, so the click
	// that followed never shows Unfollow under the cursor.
	let armed = $state(true);
	// The circle beats of a fresh follow; null once it reads Following.
	let phase = $state<Phase | null>(null);
	// Counts follows, so each one schedules its own beats.
	let run = $state(0);

	// Any follow plays the beats, whether it came from a click or from a
	// parent setting `following`.
	let prevFollowing = untrack(() => following);
	$effect(() => {
		const current = following;
		untrack(() => {
			if (current && !prevFollowing && !reduce.current) {
				phase = 'loading';
				run++;
			} else if (!current) {
				phase = null;
			}
			prevFollowing = current;
		});
	});

	// Loading gives way to the check, then the circle opens into Following.
	$effect(() => {
		if (run === 0) return;
		const ids = [
			setTimeout(() => {
				if (phase === 'loading') phase = 'confirm';
			}, LOADING_MS),
			setTimeout(() => {
				phase = null;
			}, LOADING_MS + CONFIRM_MS)
		];
		return () => {
			for (const id of ids) clearTimeout(id);
		};
	});

	const face = $derived<Face>(
		(following ? phase : null) ??
			(following
				? canHover.current && hovered && armed
					? 'unfollow'
					: 'following'
				: 'follow')
	);
	const glyphName = $derived<GlyphName>(
		face === 'follow' ? 'plus' : face === 'unfollow' ? 'cross' : 'check'
	);

	// Glyph morph: the strokes spring from the glyph they were drawn as to
	// the new one. Coming out of the spinner the check instead draws itself
	// (0.26s per stroke, delayed 0.04s and staggered 0.08s), handled by the
	// draw tweens below.
	const morphP = new Spring(1, swapOpts);
	let morphFrom = $state<[GlyphPath, GlyphPath]>(untrack(() => GLYPHS[glyphName]));
	let morphTo = $state<[GlyphPath, GlyphPath]>(untrack(() => GLYPHS[glyphName]));
	const drawTweens = [
		new Tween(1, { duration: 260, easing: easeOut }),
		new Tween(1, { duration: 260, easing: easeOut })
	];
	let prevGlyph = untrack(() => glyphName);
	let prevFace = untrack(() => face);
	$effect(() => {
		const currentFace = face;
		const currentGlyph = glyphName;
		untrack(() => {
			if (currentFace === 'confirm' && prevFace !== 'confirm' && !reduce.current) {
				morphFrom = GLYPHS.check;
				morphTo = GLYPHS.check;
				void morphP.set(1, { instant: true });
				drawTweens.forEach((tw, index) => {
					tw.set(0, { duration: 0 });
					tw.set(1, { duration: 260, easing: easeOut, delay: 40 + index * 80 });
				});
			} else if (currentGlyph !== prevGlyph) {
				const p = morphP.current;
				morphFrom = morphFrom.map((path, i) =>
					path.map((pt, j) => {
						const target = morphTo[i]![j]!;
						return [pt[0] + (target[0] - pt[0]) * p, pt[1] + (target[1] - pt[1]) * p] as Pt;
					}) as GlyphPath
				) as [GlyphPath, GlyphPath];
				morphTo = GLYPHS[currentGlyph];
				void morphP.set(0, { instant: true });
				if (reduce.current) void morphP.set(1, { instant: true });
				else morphP.target = 1;
				if (currentFace !== 'confirm') {
					for (const tw of drawTweens) tw.set(1, { duration: 0 });
				}
			}
			prevGlyph = currentGlyph;
			prevFace = currentFace;
		});
	});

	function glyphPath(index: number): string {
		const p = morphP.current;
		const pts = morphFrom[index]!.map((pt, j) => {
			const target = morphTo[index]![j]!;
			return `${pt[0] + (target[0] - pt[0]) * p} ${pt[1] + (target[1] - pt[1]) * p}`;
		});
		return `M${pts[0]}L${pts[1]}`;
	}

	// Spinner ↔ mark swap in the same 16px slot (0.12s exit).
	const faceKey = $derived<'spinner' | 'mark'>(face === 'loading' ? 'spinner' : 'mark');
	let layers = $state<FaceLayer[]>([]);
	let started = false;
	$effect(() => {
		const key = faceKey;
		untrack(() => {
			if (layers.some((l) => l.key === key && !l.exiting)) {
				started = true;
				return;
			}
			const layer: FaceLayer = {
				key,
				progress: new Spring(started && !reduce.current ? 0 : 1, swapOpts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 120, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 140);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});
	const visibleLayers = $derived(reduce.current ? layers.filter((l) => !l.exiting) : layers);

	function faceStyle(layer: FaceLayer): string {
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: scale(${1 - 0.4 * q}); filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: scale(${0.6 + 0.4 * p}); filter: blur(${3 * (1 - p)}px);`;
	}

	// Press feedback while tapped.
	const scale = new Spring(1, pressOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.95 : 1;
	});

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		const next = !following;
		play({ pitch: next ? 1 : 0.8 });
		following = next;
		if (next) armed = false;
		onFollowingChange?.(next);
	}
</script>

{#snippet faceGlyph(kind: 'spinner' | 'mark')}
	{#if kind === 'spinner'}
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			aria-hidden="true"
			class="follow-spin size-4"
		>
			<circle cx="12" cy="12" r="8" class="opacity-30" />
			<path d="M12 4a8 8 0 0 1 8 8" />
		</svg>
	{:else}
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class="size-4"
		>
			{#each [0, 1] as index (index)}
				<path
					d={glyphPath(index)}
					pathLength={1}
					style="stroke-dasharray: 1; stroke-dashoffset: {1 - drawTweens[index]!.current};"
				/>
			{/each}
		</svg>
	{/if}
{/snippet}

<!--
	A follow toggle told in three beats: the label folds away and the pill
	closes into a circle with a spinner, the spinner gives way to a check
	that draws itself, then the circle opens into an outlined Following pill.
	On devices that hover, pointing at Following turns the check into an ×
	for Unfollow.
-->
<button
	bind:this={element}
	type="button"
	aria-pressed={following}
	aria-busy={face === 'loading' || undefined}
	aria-label={name ? t('followName', { name }) : t('follow')}
	{disabled}
	onclick={handleClick}
	onpointerenter={(event) => {
		hovered = true;
		onpointerenter?.(event);
	}}
	onpointerleave={(event) => {
		hovered = false;
		armed = true;
		pressed = false;
		onpointerleave?.(event);
	}}
	onpointerdown={(event) => {
		pressed = true;
		onpointerdown?.(event);
	}}
	onpointerup={(event) => {
		pressed = false;
		onpointerup?.(event);
	}}
	onpointercancel={(event) => {
		pressed = false;
		onpointercancel?.(event);
	}}
	class={cn(
		// Constant 8px padding: with the label folded away, the pill is a
		// 32px circle around the 16px glyph.
		'inline-flex h-8 items-center rounded-full border px-2 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		(face === 'follow' || face === 'loading' || face === 'confirm') &&
			'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
		face === 'following' && 'border-border bg-transparent text-foreground',
		face === 'unfollow' && 'border-destructive/40 bg-destructive/5 text-destructive',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<span aria-hidden="true" class="relative inline-flex size-4 shrink-0">
		{#if reduce.current}
			<span class="absolute inset-0 inline-flex">
				{@render faceGlyph(faceKey)}
			</span>
		{:else}
			{#each visibleLayers as layer (layer)}
				<span class="absolute inset-0 inline-flex" style={faceStyle(layer)}>
					{@render faceGlyph(layer.key)}
				</span>
			{/each}
		{/if}
	</span>
	<!-- Follow → Following keeps "Follow" and springs "ing" in. The label is
		padded with spaces rather than CSS padding, so the gap morphs with
		the letters and an empty label folds the pill into a true circle. -->
	<span aria-hidden="true">
		<TextMorph
			text={face === 'loading' || face === 'confirm'
				? ''
				: ` ${t(face === 'unfollow' ? 'unfollow' : face)} `}
		/>
	</span>
</button>

<style>
	.follow-spin {
		animation: beui-follow-spin 0.8s linear infinite;
	}
	@keyframes beui-follow-spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
