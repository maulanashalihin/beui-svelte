<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ExpandingArrowButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the chevron pill that widens on hover or focus. */
		accentClass?: string;
		/** Classes merged onto the label text. */
		labelClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
		children?: Snippet;
	}

	const ARROW_OPACITY = [1, 0.78, 0.54, 0.32, 0.16] as const;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		class: className,
		accentClass,
		labelClass,
		disabled = false,
		element = $bindable(),
		onmouseenter,
		onmouseleave,
		onfocus,
		onblur,
		onpointerdown,
		onpointerup,
		onpointerleave,
		onpointercancel,
		...rest
	}: ExpandingArrowButtonProps = $props();

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	let hovered = $state(false);
	let focused = $state(false);
	const active = $derived(!disabled && ((canHover.current && hovered) || focused));

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !disabled ? 0.97 : 1;
	});

	// The pill glides on a width tween from its resting 52px to nearly the
	// button width (React animates `layout="size"` on the layout spring).
	const pillWidth = new Tween(52, { duration: 360, easing: easeOut });
	$effect(() => {
		const target = active && element ? Math.max(52, element.offsetWidth - 12) : 52;
		pillWidth.set(target, { duration: reduce.current ? 0 : 360, easing: easeOut });
	});

	const fade = (ms: number) => `opacity ${reduce.current ? 0 : ms}ms ${EASE_OUT_CSS}`;
</script>

{#snippet chevron(cls: string)}
	<svg viewBox="0 0 20 28" fill="none" aria-hidden="true" class={cls}>
		<circle cx="4" cy="4" r="2" fill="currentColor" />
		<circle cx="10" cy="9" r="2" fill="currentColor" />
		<circle cx="16" cy="14" r="2" fill="currentColor" />
		<circle cx="10" cy="19" r="2" fill="currentColor" />
		<circle cx="4" cy="24" r="2" fill="currentColor" />
	</svg>
{/snippet}

<button
	bind:this={element}
	type="button"
	{disabled}
	onmouseenter={(e) => {
		hovered = true;
		onmouseenter?.(e);
	}}
	onmouseleave={(e) => {
		hovered = false;
		onmouseleave?.(e);
	}}
	onfocus={(e) => {
		focused = true;
		onfocus?.(e);
	}}
	onblur={(e) => {
		focused = false;
		onblur?.(e);
	}}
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
	class={cn(
		'relative inline-flex h-16 min-w-72 items-center overflow-hidden rounded-full bg-primary p-1.5 text-primary-foreground select-none',
		'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<span
		aria-hidden="true"
		class={cn(
			'absolute inset-y-1.5 left-1.5 z-10 overflow-hidden bg-primary-foreground text-primary',
			accentClass
		)}
		style="width: {pillWidth.current}px; border-radius: 26px;"
	>
		<span
			class="absolute inset-0 grid place-items-center"
			style="opacity: {active ? 0 : 1}; transition: {fade(100)};"
		>
			{@render chevron('h-7 w-5')}
		</span>

		<span class="absolute inset-0 flex items-center justify-around px-3">
			{#each ARROW_OPACITY as opacity, index (opacity)}
				<span
					class="inline-grid place-items-center"
					style="color: rgb(10 10 10 / {opacity}); opacity: {active ? 1 : 0}; transform: translateX({active && !reduce.current ? 0 : -6}px); transition: opacity {reduce.current ? 0 : 180}ms {EASE_OUT_CSS} {active && !reduce.current ? 40 + index * 25 : 0}ms, transform {reduce.current ? 0 : 180}ms {EASE_OUT_CSS} {active && !reduce.current ? 40 + index * 25 : 0}ms;"
				>
					{@render chevron('h-7 w-5')}
				</span>
			{/each}
		</span>
	</span>

	<span
		class={cn(
			'relative z-0 mr-5 ml-[76px] text-lg font-medium tracking-[-0.02em] whitespace-nowrap',
			labelClass
		)}
		style="opacity: {active ? 0 : 1}; transform: translateX({active && !reduce.current ? 6 : 0}px); transition: {fade(120)};"
	>
		{@render children?.()}
	</span>
</button>
