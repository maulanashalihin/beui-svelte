<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DockItemProps {
		/** Content of the item, usually an icon. */
		children?: Snippet;
		/** Classes merged onto the item element. */
		class?: string;
		/**
		 * When set, the item renders as a `<button>` and calls this on press.
		 * Omit when children carry their own link or button.
		 */
		onclick?: (event: MouseEvent) => void;
		/**
		 * Moves the shared highlight pill to this item; sets `aria-pressed`
		 * on a button.
		 */
		active?: boolean;
		/** Accessible name for the button rendered when `onclick` is set. */
		'aria-label'?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_MOUSE } from '../../ease';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { DOCK_KEY, type DockContextValue } from './dock.svelte';

	let {
		children,
		class: className,
		onclick,
		active = false,
		'aria-label': ariaLabel
	}: DockItemProps = $props();

	const ctx = getContext<DockContextValue>(DOCK_KEY);
	if (!ctx) throw new Error('DockItem must be used inside <Dock>');

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	let buttonEl = $state<HTMLButtonElement | null>(null);
	let divEl = $state<HTMLDivElement | null>(null);
	const el = $derived(buttonEl ?? divEl);
	const itemSize = $derived(ctx.size);

	// Magnification springs from the cursor-follow token (folded mass).
	// The scale is a transform about the item's bottom-centre, so its centre
	// stays put while it grows and the distance maths cannot feed back.
	const magnificationSpring = new Spring(1, {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	});
	$effect(() => {
		const currentEl = el;
		const mouseX = ctx.mouseX;
		const enabled =
			ctx.magnify && canHover.current && !reduce.current && mouseX !== null && currentEl !== null;
		if (!enabled) {
			if (reduce.current) void magnificationSpring.set(1, { instant: true });
			else magnificationSpring.target = 1;
			return;
		}
		const rect = currentEl.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2;
		const range = Math.max(1, itemSize * 2);
		const distance = Math.min(1, Math.abs(mouseX - centerX) / range);
		const falloff = 0.5 + 0.5 * Math.cos(Math.PI * distance);
		magnificationSpring.target = 1 + (ctx.magnification - 1) * falloff;
	});

	$effect(() => {
		const currentEl = el;
		if (active && currentEl) ctx.activeEl = currentEl;
		else if (!active && currentEl && ctx.activeEl === currentEl) ctx.activeEl = null;
		return () => {
			if (currentEl && ctx.activeEl === currentEl) ctx.activeEl = null;
		};
	});

	const sharedClass = $derived(
		cn(
			'relative flex shrink-0 items-center justify-center rounded-full text-foreground',
			className
		)
	);
	const itemStyle = $derived(
		`width: ${itemSize}px; height: ${itemSize}px; transform: scale(${magnificationSpring.current}); transform-origin: bottom center;`
	);
</script>

{#if onclick}
	<button
		bind:this={buttonEl}
		type="button"
		{onclick}
		aria-label={ariaLabel}
		aria-pressed={active}
		style={itemStyle}
		class={cn(
			sharedClass,
			'cursor-pointer border-0 bg-transparent p-0 outline-none',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
		)}
	>
		{@render children?.()}
	</button>
{:else}
	<div bind:this={divEl} style={itemStyle} class={sharedClass}>
		{@render children?.()}
	</div>
{/if}
