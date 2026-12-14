<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline';
	export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

	export interface ButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Visual style: filled, card, ghost or outline. Default: "primary" */
		variant?: ButtonVariant;
		/** Height and padding; "icon" is a square icon-only button. Default: "md" */
		size?: ButtonSize;
		/** Scale while pressed. Default 0.97: subtle, so the press reads as feedback, not a squash. */
		pressScale?: number;
		/** Spawn a Material-style ripple from the press point. Off by default. */
		ripple?: boolean;
		/** Play a soft press sound. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	const VARIANT_CLASS: Record<ButtonVariant, string> = {
		primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
		secondary: 'border border-border bg-card text-foreground hover:border-border',
		ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
		outline: 'border border-border bg-transparent text-foreground hover:bg-muted/60'
	};

	const SIZE_CLASS: Record<ButtonSize, string> = {
		sm: 'h-8 px-3 text-xs gap-1.5 rounded-full',
		md: 'h-10 px-5 text-sm gap-2 rounded-full',
		lg: 'h-12 px-6 text-base gap-2 rounded-full',
		icon: 'h-8 w-8 rounded-full'
	};
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { EASE_OUT_CSS, SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../../hooks/use-sound.svelte';
	import { pressSound } from '../../../sounds/press';
	import { cn } from '../../../utils';
	import type { Snippet } from 'svelte';

	type Ripple = { id: number; x: number; y: number; size: number };

	let {
		variant = 'primary',
		size = 'md',
		pressScale = 0.97,
		ripple = false,
		sound = false,
		class: className,
		element = $bindable(),
		disabled = false,
		onpointerdown,
		onclick,
		children,
		...rest
	}: ButtonProps & { children?: Snippet } = $props();

	const reduce = useReducedMotion();
	// svelte/motion's Spring has no `mass`: dividing stiffness and damping by
	// it keeps the same equation of motion (m·x″ + c·x′ + k·x = 0, ÷ m).
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});

	let pressed = $state(false);
	let ripples = $state<Ripple[]>([]);
	let nextId = 0;

	$effect(() => {
		scale.target = pressed && !reduce.current ? pressScale : 1;
	});

	const play = useSound(pressSound, { enabled: () => sound });

	function handlePointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		pressed = true;
		play();
		if (ripple && !reduce.current) {
			const rect = event.currentTarget.getBoundingClientRect();
			ripples = [
				...ripples,
				{
					id: nextId++,
					x: event.clientX - rect.left,
					y: event.clientY - rect.top,
					size: Math.max(rect.width, rect.height) * 2
				}
			];
		}
		onpointerdown?.(event);
	}

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		// `detail` is 0 for a click the keyboard made; a pointer press already sounded.
		if (event.detail === 0) play();
		onclick?.(event);
	}
</script>

<!--
	Hover changes colour only: a hover scale blurs the label, and buttons
	are hovered far too often for movement to earn its place.
-->
<button
	bind:this={element}
	type="button"
	{disabled}
	onpointerdown={handlePointerDown}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	onclick={handleClick}
	class={cn(
		'inline-flex cursor-pointer items-center justify-center font-medium select-none',
		'transition-colors',
		'disabled:pointer-events-none disabled:opacity-50',
		ripple && 'relative overflow-hidden',
		VARIANT_CLASS[variant],
		SIZE_CLASS[size],
		className
	)}
	style="transform: scale({scale.current})"
	{...rest}
>
	{#if ripple && !reduce.current}
		<span class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
			{#each ripples as r (r.id)}
				<span
					class="beui-ripple absolute rounded-full bg-current"
					style="left: {r.x}px; top: {r.y}px; width: {r.size}px; height: {r.size}px; animation-timing-function: {EASE_OUT_CSS}"
					onanimationend={() => (ripples = ripples.filter((x) => x.id !== r.id))}
				></span>
			{/each}
		</span>
	{/if}
	{@render children?.()}
</button>

<style>
	.beui-ripple {
		animation: beui-ripple 0.8s forwards;
	}
	@keyframes beui-ripple {
		from {
			transform: translate(-50%, -50%) scale(0.05);
			opacity: 0.3;
		}
		to {
			transform: translate(-50%, -50%) scale(1);
			opacity: 0;
		}
	}
</style>
