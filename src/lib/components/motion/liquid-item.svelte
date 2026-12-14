<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface LiquidItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** X position of the blob in px. */
		x: number;
		/** Y position of the blob in px. */
		y: number;
		/** Blob width in px. */
		width: number;
		/** Blob height in px. */
		height: number;
		/** Corner radius in px. Default: half the shorter side */
		radius?: number;
		/** Tween duration/ease for box changes. */
		transition?: import('./liquid.svelte').LiquidTransition;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	type LiquidBox = { x: number; y: number; width: number; height: number; radius: number };
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { EASE_OUT } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import {
		cubicBezier,
		mix,
		LIQUID_KEY,
		type LiquidContextValue
	} from './liquid.svelte';

	let {
		children,
		x,
		y,
		width,
		height,
		radius,
		transition,
		class: className,
		style,
		...rest
	}: LiquidItemProps = $props();

	const context = getContext<LiquidContextValue>(LIQUID_KEY);
	if (!context) throw new Error('LiquidItem must be used within <Liquid>');

	const reduce = useReducedMotion();
	let wrapperEl = $state<HTMLDivElement | null>(null);
	let blob = $state<SVGRectElement | null>(null);
	let currentBox: LiquidBox | null = null;

	const boxRadius = $derived(radius ?? Math.min(width, height) / 2);
	const duration = $derived(reduce.current ? 0 : (transition?.duration ?? 280));
	const ease = $derived(transition?.ease ?? EASE_OUT);

	$effect(() => {
		const portal = context.getPortal();
		if (!portal) return;
		const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		rect.setAttribute('x', '0');
		rect.setAttribute('y', '0');
		rect.style.transformBox = 'fill-box';
		rect.style.transformOrigin = 'center';
		rect.style.willChange = 'transform';
		portal.append(rect);
		blob = rect;
		return () => {
			rect.remove();
			blob = null;
		};
	});

	$effect(() => {
		const wrapper = wrapperEl;
		const blobEl = blob;
		if (!wrapper || !blobEl || !context.getRoot()) return;

		const target: LiquidBox = { x, y, width, height, radius: boxRadius };
		const write = (box: LiquidBox) => {
			// Keep the interactive surface and its filtered silhouette on the same
			// frame so neither can visually outrun the other during a morph.
			const transform = `translate(${box.x}px, ${box.y}px)`;
			wrapper.style.transform = transform;
			wrapper.style.width = `${box.width}px`;
			wrapper.style.height = `${box.height}px`;
			blobEl.style.transform = transform;
			blobEl.setAttribute('width', String(box.width));
			blobEl.setAttribute('height', String(box.height));
			blobEl.setAttribute('rx', String(box.radius));
		};

		const from = currentBox;
		if (!from || duration === 0) {
			currentBox = target;
			write(target);
			return;
		}

		const easing = cubicBezier(ease);
		const startedAt = performance.now();
		let frame = 0;
		const tick = (now: number) => {
			const progress = Math.min(1, (now - startedAt) / duration);
			const eased = easing(progress);
			const current: LiquidBox = {
				x: mix(from.x, target.x, eased),
				y: mix(from.y, target.y, eased),
				width: mix(from.width, target.width, eased),
				height: mix(from.height, target.height, eased),
				radius: mix(from.radius, target.radius, eased)
			};
			currentBox = current;
			write(current);
			if (progress < 1) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});
</script>

<div
	bind:this={wrapperEl}
	class={cn('absolute top-0 left-0 z-10', className)}
	style="will-change: transform, width, height; {style ?? ''}"
	{...rest}
>
	{@render children?.()}
</div>
