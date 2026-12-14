<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export const reactionPickerMessages = {
		react: 'Add reaction',
		reacted: 'Reacted with {reaction}',
		reactions: 'Reactions',
		like: 'Like',
		love: 'Love',
		haha: 'Haha',
		fire: 'Fire',
		party: 'Party'
	};

	export type ReactionPickerMessages = typeof reactionPickerMessages;

	export type Reaction = {
		/** Unique key, used as the picker's value. */
		id: string;
		/** Name shown above the reaction on hover and used as its accessible name. */
		label: string;
		/** Icon in the tray, which flies to the trigger once picked. */
		icon: Snippet;
		/** Text colour class for the icon, e.g. "text-rose-500". */
		color?: string;
		/** Classes for the button once this reaction is picked. */
		tint?: string;
	};

	export interface ReactionPickerProps {
		/** The choices, in order. Defaults to like, love, haha, fire and party. */
		reactions?: Reaction[];
		/** The viewer's reaction id, or null for none (`bind:value`). */
		value?: string | null;
		/** The initial reaction id when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the picked reaction id, or null when the same one is picked again. */
		onValueChange?: (value: string | null) => void;
		/** Reactions from everyone else. The viewer's own is added on top. Default: 0 */
		count?: number;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<ReactionPickerMessages>;
		/** Play open and close swishes for the tray and a select on a pick. Off by default; a `SoundProvider` can mute it app-wide. Default: false */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Each reaction rises into the tray a beat after the one before it.
	const STAGGER = 0.035;
	const RISE = 12;
	// The flight: across evenly, up slowing into the peak and down speeding out
	// of it, so it traces one smooth arc instead of stalling at the top.
	const FLIGHT_MS = 460;
	const LIFT_SCALE = 1.25;
	// It lands a touch large and the button's icon settles from there.
	const LAND_SCALE = 1.15;
	const TRAY_HEIGHT = 46;
	// One reaction slot: a 36px button plus the 2px gap.
	const SLOT = 38;
	const SQUASH = { scaleX: 1.3, scaleY: 0.78 } as const;

	// Sparks from the button when it catches a reaction, alternating near and far.
	const SPARKS = Array.from({ length: 8 }, (_, index) => {
		const angle = (index / 8) * Math.PI * 2;
		const far = index % 2 === 0;
		return {
			id: index,
			x: Math.cos(angle) * (far ? 18 : 13),
			y: Math.sin(angle) * (far ? 18 : 13),
			far
		};
	});

	type Point = { x: number; y: number };
	type Flight = {
		id: number;
		reaction: Reaction;
		previous: Reaction | null;
		from: Point;
		to: Point;
		scale: number;
	};
</script>

<script lang="ts">
	import { Flame, Heart, Laugh, PartyPopper, SmilePlus, ThumbsUp } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { closeSound } from '../../sounds/close';
	import { openSound } from '../../sounds/open';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	let {
		reactions: reactionsProp,
		defaultValue = null,
		value = $bindable(untrack(() => defaultValue)),
		onValueChange,
		count = 0,
		labels,
		sound = false,
		class: className
	}: ReactionPickerProps = $props();

	const t = useMessages('ReactionPicker', reactionPickerMessages, () => labels);
	const playOpen = useSound(openSound, { enabled: () => sound });
	const playClose = useSound(closeSound, { enabled: () => sound });
	const playPick = useSound(selectSound, { enabled: () => sound });
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();

	const easeIn = cubicBezier(0.55, 0, 1, 0.45);
	const easeInOut = cubicBezier(0.77, 0, 0.175, 1);
	const springOpts = (s: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: s.stiffness / s.mass,
		damping: s.damping / s.mass
	});

	const reactions = $derived<Reaction[]>(
		reactionsProp ?? [
			{
				id: 'like',
				label: t('like'),
				icon: thumbsUpIcon,
				color: 'text-sky-500',
				tint: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400'
			},
			{
				id: 'love',
				label: t('love'),
				icon: heartIcon,
				color: 'text-rose-500',
				tint: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
			},
			{
				id: 'haha',
				label: t('haha'),
				icon: laughIcon,
				color: 'text-amber-500',
				tint: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
			},
			{
				id: 'fire',
				label: t('fire'),
				icon: flameIcon,
				color: 'text-orange-500',
				tint: 'border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400'
			},
			{
				id: 'party',
				label: t('party'),
				icon: partyIcon,
				color: 'text-emerald-500',
				tint: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
			}
		]
	);

	let open = $state(false);
	let active = $state<string | null>(null);
	let flight = $state<Flight | null>(null);
	let flightPos = $state({ x: 0, y: 0, scale: 1, rotate: 0 });
	// Counts catches, so each landing replays the pop and the sparks.
	let catches = $state(0);

	const chosen = $derived(reactions.find((reaction) => reaction.id === value) ?? null);
	// While a reaction is in the air, the button still shows what it had, so
	// nothing changes on it until the catch.
	const shown = $derived(flight ? flight.previous : chosen);
	const total = $derived(count + (value ? 1 : 0));
	const startIndex = $derived(Math.max(0, reactions.findIndex((r) => r.id === value)));
	const activeIndex = $derived(reactions.findIndex((r) => r.id === active));

	let rootEl = $state<HTMLElement | null>(null);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let iconEl = $state<HTMLElement | null>(null);
	let trayEl = $state<HTMLElement | null>(null);

	// The tray's reveal: 1 is a circle over the icon, 0 is fully open. It
	// springs open on open and morphs back into the circle as the tray leaves,
	// so it is already closed when the next tray mounts.
	const reveal = new Tween(1, { duration: 480, easing: easeOut });
	const trayProgress = new Tween(0, { duration: 380, easing: easeOut });
	const trayOpacity = new Tween(0, { duration: 120, easing: easeOut });
	const presence = usePresence(
		() => open,
		() => 160
	);

	$effect(() => {
		const isOpen = open;
		const isReduce = reduce.current;
		if (isReduce) {
			reveal.set(isOpen ? 0 : 1, { duration: 0 });
			trayProgress.set(isOpen ? 1 : 0, { duration: 0 });
			trayOpacity.set(isOpen ? 1 : 0, { duration: isOpen ? 120 : 140, easing: easeOut });
			return;
		}
		if (isOpen) {
			reveal.set(0, { duration: 480, easing: easeOut });
			trayProgress.set(1, { duration: 380, easing: easeOut });
			trayOpacity.set(1, { duration: 120, easing: easeOut });
		} else {
			reveal.set(1, { duration: 140, easing: easeOut });
			trayProgress.set(0, { duration: 140, easing: easeOut });
			trayOpacity.set(0, { duration: 140, easing: easeOut });
		}
	});

	// The hover blob: springs between slots and stretches with its speed.
	const blobX = new Spring(0, {
		stiffness: 520 / 0.6,
		damping: 34 / 0.6
	});
	let blobVel = $state(0);
	$effect(() => {
		let raf = 0;
		let prevX = untrack(() => blobX.current);
		let prevT = performance.now();
		const step = (now: number) => {
			const x = blobX.current;
			const dt = now - prevT;
			if (dt > 0) {
				const v = ((x - prevX) / dt) * 1000;
				blobVel += (v - blobVel) * 0.25;
			}
			prevX = x;
			prevT = now;
			raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});
	const blobScaleX = $derived(1 + Math.min(Math.abs(blobVel) / 2200, 0.45));
	const blobScaleY = $derived(1 - (blobScaleX - 1) * 0.35);

	const hover = (id: string) => {
		const index = reactions.findIndex((reaction) => reaction.id === id);
		if (index === -1) return;
		if (active === null || reduce.current) blobX.set(index * SLOT, { instant: true });
		else blobX.target = index * SLOT;
		active = id;
	};

	// Trigger press feedback.
	const pressScale = new Spring(1, springOpts(SPRING_PRESS));
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.94 : 1;
	});

	// Close and hand focus back to the button when it was inside the tray.
	function closeTray() {
		if (rootEl?.contains(document.activeElement)) triggerEl?.focus();
		open = false;
		active = null;
	}
	// Closing without a pick; a pick closes quietly behind its own sound.
	function dismissTray() {
		playClose();
		closeTray();
	}
	useDismiss({
		open: () => open,
		onDismiss: () => dismissTray(),
		isInside: (target) => rootEl?.contains(target) ?? false
	});

	// Opening by keyboard moves focus to the current reaction, or the first.
	let focusOnOpen = false;
	$effect(() => {
		if (!open || !focusOnOpen) return;
		focusOnOpen = false;
		const index = startIndex;
		void tick().then(() =>
			requestAnimationFrame(() => {
				const buttons =
					trayEl?.querySelectorAll<HTMLButtonElement>('[data-reaction-option]');
				buttons?.[index]?.focus();
			})
		);
	});

	/** The centre of an element, relative to an origin rect. */
	function centre(el: Element | null | undefined, origin: DOMRect): Point | null {
		if (!el) return null;
		const rect = el.getBoundingClientRect();
		return {
			x: rect.left + rect.width / 2 - origin.left,
			y: rect.top + rect.height / 2 - origin.top
		};
	}

	function pick(reaction: Reaction, index: number) {
		const next = reaction.id === value ? null : reaction.id;
		playPick({ pitch: next ? 1.1 : 0.85 });
		// Measure both ends now, while the tray is still open: the icon itself,
		// so a lifted one leaves from where it is drawn.
		const root = rootEl?.getBoundingClientRect();
		const source = trayEl?.querySelector<HTMLElement>(`[data-option-icon="${index}"]`);
		const from = root && centre(source, root);
		const to = root && centre(iconEl, root);
		if (next && from && to && !reduce.current) {
			const scale = active === reaction.id ? LIFT_SCALE : 1;
			flight = { id: Date.now(), reaction, previous: chosen, from, to, scale };
			flightPos = { x: from.x, y: from.y, scale, rotate: 0 };
			// The flying copy takes over from here; hide the original.
			if (source) source.style.visibility = 'hidden';
		} else if (next) {
			catches++;
		}
		value = next;
		onValueChange?.(next);
		closeTray();
	}

	// The picked reaction in the air: across on one curve, up then down on another.
	$effect(() => {
		const current = flight;
		if (!current) return;
		let raf = 0;
		const start = performance.now();
		const peakY = Math.min(current.from.y, current.to.y) - 18;
		const step = (now: number) => {
			const t = Math.min((now - start) / FLIGHT_MS, 1);
			const x = current.from.x + (current.to.x - current.from.x) * easeInOut(t);
			let y: number;
			let scale: number;
			let rotate: number;
			if (t < 0.4) {
				const p = t / 0.4;
				y = current.from.y + (peakY - current.from.y) * easeOut(p);
				scale = current.scale + (1.4 - current.scale) * easeOut(p);
				rotate = -12 * easeOut(p);
			} else {
				const p = (t - 0.4) / 0.6;
				y = peakY + (current.to.y - peakY) * easeIn(p);
				scale = 1.4 + (LAND_SCALE - 1.4) * easeIn(p);
				rotate = -12 + 12 * easeInOut(p);
			}
			flightPos = { x, y, scale, rotate };
			if (t < 1) {
				raf = requestAnimationFrame(step);
			} else {
				flight = null;
				catches++;
			}
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});

	function onTrayKeyDown(event: KeyboardEvent) {
		const buttons = Array.from(
			trayEl?.querySelectorAll<HTMLButtonElement>('[data-reaction-option]') ?? []
		);
		const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step || index === -1) return;
		event.preventDefault();
		buttons[(index + step + reactions.length) % reactions.length]?.focus();
	}

	// Trigger icon swap keying: a caught reaction replays the jelly catch.
	const iconKey = $derived(`${shown?.id ?? 'none'}-${shown ? catches : 0}`);
	let animIconKey = $state(untrack(() => iconKey));
	let hasSwapped = $state(false);
	let prevIconKey = untrack(() => iconKey);
	$effect(() => {
		if (iconKey === prevIconKey) return;
		prevIconKey = iconKey;
		animIconKey = iconKey;
		hasSwapped = true;
	});
</script>

{#snippet thumbsUpIcon()}
	<ThumbsUp class="size-5" />
{/snippet}
{#snippet heartIcon()}
	<Heart class="size-5" />
{/snippet}
{#snippet laughIcon()}
	<Laugh class="size-5" />
{/snippet}
{#snippet flameIcon()}
	<Flame class="size-5" />
{/snippet}
{#snippet partyIcon()}
	<PartyPopper class="size-5" />
{/snippet}

<div bind:this={rootEl} class={cn('relative inline-flex', className)}>
	<button
		bind:this={triggerEl}
		type="button"
		aria-haspopup="true"
		aria-expanded={open}
		aria-label={chosen ? t('reacted', { reaction: chosen.label }) : t('react')}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		onpointercancel={() => (pressed = false)}
		onclick={() => {
			if (open) return dismissTray();
			playOpen();
			open = true;
		}}
		onkeydown={(event) => {
			if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowUp')
				focusOnOpen = true;
			if (event.key === 'ArrowUp' && !open) {
				event.preventDefault();
				playOpen();
				open = true;
			}
		}}
		class={cn(
			'relative inline-flex h-9 items-center gap-1.5 rounded-full border pr-3.5 pl-2.5 text-sm font-medium tabular-nums transition-colors duration-200',
			'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
			shown?.tint ?? 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground'
		)}
		style="transform: scale({pressScale.current});"
	>
		<span
			bind:this={iconEl}
			aria-hidden="true"
			class="relative inline-flex size-5 items-center justify-center"
		>
			<!-- The catch: sparks in the reaction's colour from where it lands. -->
			{#if catches > 0 && !reduce.current && chosen}
				{#key catches}
					<span
						class={cn('pointer-events-none absolute inset-0', chosen.color)}
					>
						{#each SPARKS as spark (spark.id)}
							<span
								class={cn(
									'rp-spark absolute top-1/2 left-1/2 rounded-full bg-current',
									spark.far ? 'size-1' : 'size-[3px]'
								)}
								style="--sx: {spark.x}px; --sy: {spark.y}px; animation-delay: {spark.far
									? 0
									: 40}ms;"
							></span>
						{/each}
					</span>
				{/key}
			{/if}
			{#key iconKey}
				<span
					class={cn(
						'inline-flex will-change-[opacity,transform]',
						hasSwapped &&
							iconKey === animIconKey &&
							(reduce.current
								? 'rp-fade'
								: shown
									? 'rp-jelly'
									: 'rp-settle')
					)}
				>
					{#if shown}
						{@render shown.icon()}
					{:else}
						<SmilePlus class="size-5" />
					{/if}
				</span>
			{/key}
		</span>
		{#if total > 0}
			<DigitSwap value={total} direction={value ? 'up' : 'down'} />
		{/if}
	</button>

	{#if presence.present}
		{@const p = trayProgress.current}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={trayEl}
			role="group"
			aria-label={t('reactions')}
			onkeydown={onTrayKeyDown}
			onpointerleave={() => (active = null)}
			inert={!open}
			class="absolute bottom-full left-0 z-20 mb-2 flex items-center gap-0.5 rounded-full border border-border bg-background p-1"
			style="transform-origin: 20px calc(100% + 26px); clip-path: inset(0 calc((100% - {TRAY_HEIGHT}px) * {reveal.current}) 0 0 round 999px); opacity: {trayOpacity.current}; transform: scale({0.85 +
				0.15 * p}) translateY({(1 - p) * (reduce.current ? 0 : 8)}px); {presence.gateStyle}"
		>
			<!-- The hover blob, gliding under whichever reaction is lifted. -->
			<span
				aria-hidden="true"
				class="pointer-events-none absolute top-1 left-1 size-9 rounded-full bg-muted transition-opacity duration-150"
				style="transform: translateX({blobX.current}px) scale({blobScaleX}, {blobScaleY}); opacity: {active ? 1 : 0};"
			></span>
			{#each reactions as reaction, index (reaction.id)}
				{@const lifted = active === reaction.id && !reduce.current}
				{@const near =
					!reduce.current && activeIndex !== -1 && Math.abs(index - activeIndex) === 1}
				<button
					type="button"
					data-reaction-option={reaction.id}
					aria-label={reaction.label}
					aria-pressed={reaction.id === value}
					tabindex={index === startIndex ? 0 : -1}
					onclick={() => pick(reaction, index)}
					onpointerenter={() => canHover.current && hover(reaction.id)}
					onfocus={() => hover(reaction.id)}
					onblur={() => {
						if (active === reaction.id) active = null;
					}}
					class={cn(
						'rp-rise relative inline-flex size-9 items-center justify-center rounded-full transition-colors',
						'focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
						reaction.color,
						reaction.id === value && 'bg-muted',
						reduce.current && '[animation:none]'
					)}
					style="animation-delay: {reduce.current ? 0 : index * STAGGER * 1000}ms;"
				>
					<!-- Only the icon lifts and grows, so the name chip stays crisp. -->
					<span
						data-option-icon={index}
						class="inline-flex will-change-transform"
						style="transform: {lifted
							? 'translateY(-6px) scale(1.25)'
							: near
								? 'translateY(-2px) scale(1.08)'
								: 'none'}; transition: transform 220ms {EASE_OUT_CSS};"
					>
						{@render reaction.icon()}
					</span>
					<!-- The name rides above the lifted reaction. -->
					{#if lifted}
						<span
							aria-hidden="true"
							class="rp-chip pointer-events-none absolute bottom-full left-1/2 mb-2.5 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-foreground"
							style="translate: -50% 0;"
						>
							{reaction.label}
						</span>
					{/if}
				</button>
			{/each}
		</div>
	{/if}

	<!-- The picked reaction in the air: across on one curve, up then down on another. -->
	{#if flight}
		<span
			aria-hidden="true"
			class={cn(
				'pointer-events-none absolute top-0 left-0 z-30 inline-flex',
				flight.reaction.color
			)}
			style="transform: translate(calc(-50% + {flightPos.x}px), calc(-50% + {flightPos.y}px)) rotate({flightPos.rotate}deg) scale({flightPos.scale});"
		>
			{@render flight.reaction.icon()}
		</span>
	{/if}
</div>

<style>
	/* Each reaction rises into the tray a beat after the one before it. */
	.rp-rise {
		animation: beui-rp-rise 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-rp-rise {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	/* The name rides above the lifted reaction. */
	.rp-chip {
		animation: beui-rp-chip 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-rp-chip {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	/* The catch: the icon lands squashed and wobbles back to shape. */
	.rp-jelly {
		animation: beui-rp-jelly 0.5s ease-out both;
	}
	@keyframes beui-rp-jelly {
		0% {
			opacity: 1;
			transform: scale(1.495, 0.897);
		}
		35% {
			transform: scale(0.94, 1.08);
		}
		60% {
			transform: scale(1.05, 0.97);
		}
		100% {
			opacity: 1;
			transform: scale(1, 1);
		}
	}
	/* The smiley comes back from above. */
	.rp-settle {
		animation: beui-rp-settle 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-rp-settle {
		from {
			opacity: 0;
			transform: translateY(-6px) scale(0.5);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	.rp-fade {
		animation: beui-rp-fade 0.14s ease-out both;
	}
	@keyframes beui-rp-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	/* Sparks burst out and fade as they slow. */
	.rp-spark {
		animation: beui-rp-spark 0.5s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-rp-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) translate(0, 0);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) translate(var(--sx), var(--sy));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rp-rise,
		.rp-chip,
		.rp-jelly,
		.rp-settle,
		.rp-spark {
			animation: none;
		}
	}
</style>
