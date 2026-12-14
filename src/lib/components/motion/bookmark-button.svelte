<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const bookmarkButtonMessages = {
		save: 'Save',
		saved: 'Saved',
		saveName: 'Save {name}'
	};

	export type BookmarkButtonMessages = typeof bookmarkButtonMessages;

	export interface BookmarkButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the item is saved, for controlled use (`bind:saved`). */
		saved?: boolean;
		/** The initial saved state when uncontrolled. Default: false */
		defaultSaved?: boolean;
		/** Called with the new state when the button is pressed. */
		onSavedChange?: (saved: boolean) => void;
		/** Show "Save" / "Saved" next to the icon. Icon only when false. Default: true */
		showLabel?: boolean;
		/** What is being saved, for the accessible name ("Save {name}"). */
		name?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<BookmarkButtonMessages>;
		/** Play a soft drop on save and a tap on unsave. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	const RIBBON =
		'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v15.5L12 16.5l-6.5 4V5A1.5 1.5 0 0 1 7 3.5z';
	const CHECK = 'M9 9.75l2.1 2.1L15 8';

	// The ribbon falls into the outline and lands on a light spring, a
	// physical drop rather than a fade. It lifts back out on an accelerating
	// curve, the way something pulled up leaves.
	const DROP = { stiffness: 520, damping: 26, mass: 0.7 } as const;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { EASE_IN, SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { cubicBezier } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { dropSound } from '../../sounds/drop';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';
	import TextMorph from './text-morph.svelte';

	const easeIn = cubicBezier(...EASE_IN);

	let {
		defaultSaved = false,
		saved = $bindable(untrack(() => defaultSaved)),
		onSavedChange,
		showLabel = true,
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
		...rest
	}: BookmarkButtonProps = $props();

	const t = useMessages('BookmarkButton', bookmarkButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const playSave = useSound(dropSound, { enabled: () => sound });
	const playUnsave = useSound(tapSound, { enabled: () => sound });

	// Press feedback while tapped.
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.94 : 1;
	});

	// Ribbon travel: a spring landing on save, an accelerating tween lifting
	// back out on unsave. Starting either one syncs from wherever the ribbon
	// currently is, so a press mid-flight bends instead of jumping.
	const ribbonSpring = new Spring(untrack(() => (saved ? 0 : -24)), {
		stiffness: DROP.stiffness / DROP.mass,
		damping: DROP.damping / DROP.mass
	});
	const ribbonLift = new Tween(untrack(() => (saved ? 0 : -24)), {
		duration: 200,
		easing: easeIn
	});
	let lifting = $state(false);
	let prevSaved = untrack(() => saved);
	$effect(() => {
		const current = saved;
		untrack(() => {
			if (current === prevSaved) return;
			const at = lifting ? ribbonLift.current : ribbonSpring.current;
			if (reduce.current) {
				lifting = false;
				void ribbonSpring.set(current ? 0 : -24, { instant: true });
			} else if (current) {
				lifting = false;
				void ribbonSpring.set(at, { instant: true });
				ribbonSpring.target = 0;
			} else {
				lifting = true;
				ribbonLift.set(at, { duration: 0 });
				ribbonLift.target = -24;
			}
			prevSaved = current;
		});
	});
	const ribbonY = $derived(lifting ? ribbonLift.current : ribbonSpring.current);

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		const next = !saved;
		if (next) playSave();
		else playUnsave({ pitch: 0.85 });
		saved = next;
		onSavedChange?.(next);
	}
</script>

<!--
	A save toggle. Saving drops a filled ribbon into the bookmark from above;
	it lands with a little spring and a check cuts into it while the label
	rolls to Saved. Unsaving lifts the ribbon back out the top.
-->
<button
	bind:this={element}
	type="button"
	aria-pressed={saved}
	aria-label={name ? t('saveName', { name }) : t('save')}
	{disabled}
	onclick={handleClick}
	onpointerdown={(event) => {
		pressed = true;
		onpointerdown?.(event);
	}}
	onpointerup={(event) => {
		pressed = false;
		onpointerup?.(event);
	}}
	onpointerleave={(event) => {
		pressed = false;
		onpointerleave?.(event);
	}}
	onpointercancel={(event) => {
		pressed = false;
		onpointercancel?.(event);
	}}
	class={cn(
		'inline-flex h-8 items-center rounded-full border px-2 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		saved
			? 'border-primary/30 bg-primary/10 text-primary'
			: 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<!-- The svg clips to its box, so the ribbon is hidden above it until it falls in. -->
	<svg
		viewBox="0 0 24 24"
		fill="none"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		class="size-4 shrink-0 overflow-hidden"
	>
		<path d={RIBBON} stroke="currentColor" stroke-width="2" />
		<g
			style="transform: translateY({ribbonY}px); opacity: {reduce.current
				? saved
					? 1
					: 0
				: 1}; transition: {reduce.current ? `opacity 150ms ${EASE_OUT_CSS}` : 'none'};"
		>
			<path d={RIBBON} fill="currentColor" stroke="currentColor" stroke-width="2" />
			<path
				d={CHECK}
				class="stroke-background"
				stroke-width="2"
				pathLength={1}
				style="stroke-dasharray: 1; stroke-dashoffset: {saved
					? 0
					: 1}; transition: stroke-dashoffset {reduce.current
					? 0
					: saved
						? 220
						: 100}ms {EASE_OUT_CSS} {reduce.current || !saved ? 0 : 160}ms;"
			/>
		</g>
	</svg>
	{#if showLabel}
		<!-- Save → Saved keeps the word and springs a "d" onto the end. -->
		<span aria-hidden="true" class="px-1.5">
			<TextMorph text={saved ? t('saved') : t('save')} />
		</span>
	{/if}
</button>
