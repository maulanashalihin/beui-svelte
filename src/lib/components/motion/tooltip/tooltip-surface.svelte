<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface TooltipSurfaceProps {
		/** Start the entrance only after the positioning layer has been measured. Default: true */
		ready?: boolean;
		/**
		 * Appear and disappear without animating: a label opened from the keyboard,
		 * or one of a row of tooltips the pointer is moving along.
		 */
		instant?: boolean;
		/** Classes merged onto the tooltip surface. */
		class?: string;
		/** Id of the surface (the trigger's `aria-describedby` target). */
		id?: string;
		/** Hide from assistive tech when the surface is only visual (`asLabel` tooltips). */
		'aria-hidden'?: boolean | 'true' | 'false';
		/** Inline styles, e.g. the pointer-events gate during exit/follow-cursor. */
		style?: string;
		onpointerenter?: (event: PointerEvent & { currentTarget: HTMLElement }) => void;
		onpointerleave?: (event: PointerEvent & { currentTarget: HTMLElement }) => void;
		children?: Snippet;
	}

	/** cubic-bezier(0.16, 1, 0.3, 1) — beUI's EASE_OUT, as an easing function. */
	export function easeOutCubicBezier(t: number) {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		// Newton-Raphson on the bezier x(t) curve, control points (0.16, 1), (0.3, 1).
		let x = t;
		for (let i = 0; i < 8; i++) {
			const cx = 3 * (1 - x) * (1 - x) * x * 0.16 + 3 * (1 - x) * x * x * 0.3 + x * x * x;
			const dx = 3 * (1 - x) * (1 - x) * 0.16 + 6 * (1 - x) * x * (0.3 - 0.16) + 3 * x * x * (1 - 0.3);
			const err = cx - t;
			if (Math.abs(err) < 1e-6) break;
			x -= err / dx;
		}
		const cy = 3 * (1 - x) * (1 - x) * x + 3 * (1 - x) * x * x + x * x * x;
		return cy;
	}

	function surfaceCss(t: number, reduce: boolean) {
		const scale = reduce ? 1 : 0.97 + 0.03 * t;
		return `opacity: ${t}; transform: scale(${scale});`;
	}

	export function surfaceIn(_node: HTMLElement, params: { instant: boolean; reduce: boolean }) {
		return {
			duration: params.instant ? 0 : 180,
			easing: easeOutCubicBezier,
			css: (t: number) => surfaceCss(t, params.reduce)
		};
	}

	export function surfaceOut(_node: HTMLElement, params: { instant: boolean; reduce: boolean }) {
		return {
			duration: params.instant ? 0 : 120,
			// Svelte reverses `t` for outros, so the same curve plays backwards.
			easing: easeOutCubicBezier,
			css: (t: number) => surfaceCss(t, params.reduce)
		};
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		ready = true,
		instant = false,
		class: className,
		id,
		'aria-hidden': ariaHidden,
		style,
		onpointerenter,
		onpointerleave,
		children
	}: TooltipSurfaceProps = $props();

	const reduce = useReducedMotion();
</script>

<!--
	Presentation only: the unanimated parent (positioner) owns measurement.
	13px is half a one-line tooltip's height: one line reads as a pill, and
	taller content gets rounded corners instead of round ends.
-->
<span
	role="tooltip"
	{id}
	aria-hidden={ariaHidden}
	in:surfaceIn={{ instant, reduce: reduce.current }}
	out:surfaceOut={{ instant, reduce: reduce.current }}
	onpointerenter={onpointerenter}
	onpointerleave={onpointerleave}
	style="transform-origin: var(--tooltip-origin, center); {style ?? ''} {ready ? '' : 'visibility: hidden;'}"
	class={cn(
		'block whitespace-nowrap rounded-[13px] border border-border bg-background px-3 py-1 text-xs font-medium text-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)]',
		className
	)}
>
	{@render children?.()}
</span>
