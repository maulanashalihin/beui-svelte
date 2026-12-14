<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ColorSelectorListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { COLOR_SELECTOR_KEY, type ColorSelectorContextValue } from './color-selector.svelte';

	let { class: className, children, ...rest }: ColorSelectorListProps = $props();

	const ctx = getContext<ColorSelectorContextValue>(COLOR_SELECTOR_KEY);
	if (!ctx) throw new Error('ColorSelectorList must be used within ColorSelector');

	const reduce = useReducedMotion();
	let listEl = $state<HTMLDivElement | null>(null);

	// Selection ring springs x/y between swatches; an arc tween adds the hop
	// bulge (strength -0.2 * distance) perpendicular to travel.
	const opts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const ringX = new Spring(0, opts);
	const ringY = new Spring(0, opts);
	const arc = new Tween(0, { duration: 420, easing: easeOut });
	let arcDist = $state(0);
	let ringReady = $state(false);

	let prevCenter: { x: number; y: number } | null = null;

	$effect(() => {
		const value = ctx.value;
		const list = listEl;
		if (!list) return;
		void children;
		const swatch = list.querySelector<HTMLElement>(`[data-color-value="${value}"]`);
		if (!swatch) {
			ringReady = false;
			return;
		}
		const lr = list.getBoundingClientRect();
		const sr = swatch.getBoundingClientRect();
		const box = {
			x: sr.left - lr.left + list.scrollLeft - 4,
			y: sr.top - lr.top + list.scrollTop - 4,
			width: sr.width + 8,
			height: sr.height + 8,
			cx: sr.left + sr.width / 2,
			cy: sr.top + sr.height / 2
		};
		const first = !ringReady;
		if (prevCenter && !first && !reduce.current) {
			const dx = box.cx - prevCenter.x;
			const dy = box.cy - prevCenter.y;
			arcDist = Math.hypot(dx, dy);
			if (arcDist > 1) {
				arc.set(0, { duration: 0 });
				arc.target = 1;
			}
		}
		prevCenter = { x: box.cx, y: box.cy };
		if (first || reduce.current) {
			void ringX.set(box.x, { instant: true });
			void ringY.set(box.y, { instant: true });
		} else {
			ringX.target = box.x;
			ringY.target = box.y;
		}
		ringReady = true;
		ringBox = box;
	});

	let ringBox = $state<{ width: number; height: number } | null>(null);
	// The hop bulges below the row for horizontal travel (mirrors arc(-0.2)).
	const arcOffsetY = $derived(Math.sin(Math.PI * arc.current) * -0.2 * arcDist * -1);
</script>

<div
	bind:this={listEl}
	{...rest}
	class={cn('relative flex flex-wrap items-center gap-3 p-1', className)}
>
	{#if ringReady && ringBox}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute rounded-full border-2"
			style="left: 0; top: 0; width: {ringBox.width}px; height: {ringBox.height}px; border-color: color-mix(in srgb, var(--color-ring, #000) 65%, transparent); transform: translate({ringX.current}px, {ringY.current + arcOffsetY}px); --color-ring: {ctx.value};"
		></span>
	{/if}
	{@render children?.()}
</div>
