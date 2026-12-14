<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Spring as SpringType } from 'svelte/motion';
	import {
		PANEL_RADIUS,
		RAIL_HEIGHT,
		SURFACE_INSET,
		liquidTabPath
	} from './morphing-tabs.svelte';

	export interface MorphingTabsTabProps {
		/** The tab's id. */
		id: string;
		/** The slot's left edge this tab settles into. */
		targetLeft: number;
		/** Whether this tab is being dragged. */
		dragging: boolean;
		/** The dragged tab's live left edge. */
		dragLeft: number;
		/** The active surface's left edge when nothing is dragging. */
		surfaceLeft: number;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Whether this tab is active (carries the liquid surface). */
		active: boolean;
		/** Whether any tab is being dragged. */
		anyDragging: boolean;
		/** The surface width the liquid path spans. */
		surfaceWidth: number;
		/** The design tab width. */
		tabWidth: number;
		/** Classes for the liquid surface. */
		surfaceClassName?: string;
		/** Stacking order of the tab. */
		zIndex: number;
		/** Classes for the tab wrapper. */
		className?: string;
		/** Registers this tab's position spring with the owner. */
		registerPosition: (id: string, position: SpringType<number> | null) => void;
		/** Pointer went down on the tab. */
		onPointerDown: (event: PointerEvent) => void;
		/** Pointer moved (drag in flight). */
		onPointerMove: (event: PointerEvent) => void;
		/** Pointer released. */
		onPointerUp: (event: PointerEvent) => void;
		/** Pointer cancelled by the platform. */
		onPointerCancel: (event: PointerEvent) => void;
		/** The tab lost pointer capture. */
		onLostPointerCapture: (event: PointerEvent) => void;
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// SPRING_GLIDE (stiffness 700, damping 50, mass 0.5) converted to Svelte's
	// per-frame spring model (ω = √(k/m) ≈ 37.4 rad/s, k = (ω/60)² ≈ 0.39,
	// damping clamped to the 0..1 range) - the same conversion the popover
	// and listbox panel use for their duration springs, so the glide keeps
	// its critically-damped character instead of snapping.
	const GLIDE_SPRING = { stiffness: 0.389, damping: 1 };
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cn } from '../../utils';

	let {
		id,
		targetLeft,
		dragging,
		dragLeft,
		surfaceLeft,
		reduce,
		active,
		anyDragging,
		surfaceWidth,
		tabWidth,
		surfaceClassName,
		zIndex,
		className,
		registerPosition,
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onPointerCancel,
		onLostPointerCapture,
		children
	}: MorphingTabsTabProps = $props();

	const position = new Spring(untrack(() => targetLeft), { ...GLIDE_SPRING });

	$effect(() => {
		const target = targetLeft;
		if (reduce) void position.set(target, { instant: true });
		else position.target = target;
	});

	$effect(() => {
		registerPosition(id, position);
		return () => registerPosition(id, null);
	});

	// The liquid surface is driven by whichever value is really moving: the
	// dragged tab's finger position while it drags, the displaced tabs' own
	// springs while they glide out of its way, and the surface spring at rest.
	const liquidLeft = $derived(
		anyDragging ? (dragging ? dragLeft : position.current) : surfaceLeft
	);
	const path = $derived(liquidTabPath(liquidLeft, surfaceWidth, tabWidth));
	const x = $derived(dragging ? dragLeft : position.current);
</script>

{#if active && surfaceWidth > SURFACE_INSET * 2}
	<svg
		aria-hidden="true"
		focusable="false"
		viewBox="0 0 {surfaceWidth} {RAIL_HEIGHT + PANEL_RADIUS}"
		preserveAspectRatio="none"
		class={cn(
			'pointer-events-none absolute inset-x-0 top-0 h-[108px] w-full text-[#fafaf8]',
			dragging ? 'z-20' : 'z-0',
			surfaceClassName
		)}
	>
		<path d={path} fill="currentColor" />
	</svg>
{/if}
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	style="z-index: {zIndex}; transform: translate3d({x}px, 0, 0);"
	class={className}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onlostpointercapture={onLostPointerCapture}
>
	{@render children?.()}
</div>
