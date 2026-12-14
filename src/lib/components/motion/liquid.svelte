<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type LiquidEase = readonly [number, number, number, number];

	export type LiquidTransition = {
		duration?: number;
		ease?: LiquidEase;
	};

	export interface LiquidContextValue {
		getRoot: () => HTMLDivElement | null;
		getPortal: () => SVGGElement | null;
	}

	export const LIQUID_KEY = 'beui-liquid';

	export interface LiquidProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Blur radius of the goo filter. Default: 6 */
		blur?: number;
		/** Goo contrast. Default: 18 */
		contrast?: number;
		/** Blob fill color. Default: "var(--background)" */
		fill?: string;
		/** Edge stroke color. Default: "var(--foreground)" */
		edgeColor?: string;
		/** Edge stroke opacity. Default: 0.08 */
		edgeOpacity?: number;
		/** Edge stroke width in px; 0 disables the edge. Default: 1 */
		edgeWidth?: number;
		/** Extra filter region padding in px. Default: 24 */
		filterPadding?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** The root element itself, for `bind:this` consumers. */
		element?: HTMLDivElement;
		children?: Snippet;
	}

	export function mix(from: number, to: number, progress: number) {
		return from + (to - from) * progress;
	}

	export function cubicBezier([x1, y1, x2, y2]: LiquidEase) {
		return (progress: number) => {
			if (progress <= 0) return 0;
			if (progress >= 1) return 1;
			let lower = 0;
			let upper = 1;
			for (let index = 0; index < 20; index++) {
				const time = (lower + upper) / 2;
				const inverse = 1 - time;
				const x =
					3 * inverse * inverse * time * x1 +
					3 * inverse * time * time * x2 +
					time ** 3;
				if (x < progress) lower = time;
				else upper = time;
			}
			const time = (lower + upper) / 2;
			const inverse = 1 - time;
			return (
				3 * inverse * inverse * time * y1 +
				3 * inverse * time * time * y2 +
				time ** 3
			);
		};
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { cn } from '../../utils';

	let {
		blur = 6,
		contrast = 18,
		fill = 'var(--background)',
		edgeColor = 'var(--foreground)',
		edgeOpacity = 0.08,
		edgeWidth = 1,
		filterPadding = 24,
		class: className,
		style,
		element = $bindable(),
		children,
		...rest
	}: LiquidProps = $props();

	let portalEl = $state<SVGGElement | null>(null);
	let size = $state({ width: 0, height: 0 });
	const filterId = untrack(
		() => `liquid-${Math.random().toString(36).slice(2, 10).replace(/[^a-zA-Z0-9_-]/g, '')}`
	);
	const intercept = $derived(Math.round((0.5 - contrast * (5 / 12)) * 100) / 100);
	const padding = $derived(Math.ceil(blur * 3 + filterPadding));

	$effect(() => {
		const root = element;
		if (!root) return;
		const measure = () => {
			const next = { width: root.offsetWidth, height: root.offsetHeight };
			if (size.width !== next.width || size.height !== next.height) size = next;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(root);
		return () => observer.disconnect();
	});

	const ctx: LiquidContextValue = {
		getRoot: () => element ?? null,
		getPortal: () => portalEl
	};
	setContext(LIQUID_KEY, ctx);
</script>

<div
	bind:this={element}
	class={cn('relative isolate', className)}
	{style}
	{...rest}
>
	<svg
		aria-hidden="true"
		focusable="false"
		class="pointer-events-none absolute inset-0 z-0 size-full overflow-visible"
	>
		<defs>
			<filter
				id={filterId}
				x={-padding}
				y={-padding}
				width={size.width + padding * 2}
				height={size.height + padding * 2}
				filterUnits="userSpaceOnUse"
				color-interpolation-filters="sRGB"
			>
				<feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blur" />
				<feColorMatrix
					in="blur"
					type="matrix"
					values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 {contrast} {intercept}"
					result="goo"
				/>
				<feComposite in="SourceGraphic" in2="goo" operator="atop" result="shape" />
				{#if edgeWidth > 0}
					<feColorMatrix
						in="shape"
						type="matrix"
						values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 60 -29.5"
						result="solid-shape"
					/>
					<feMorphology in="solid-shape" operator="erode" radius={edgeWidth} result="inset-shape" />
					<feComposite in="solid-shape" in2="inset-shape" operator="out" result="edge-mask" />
					<feFlood flood-color={edgeColor} flood-opacity={edgeOpacity} result="edge-color" />
					<feComposite in="edge-color" in2="edge-mask" operator="in" result="edge" />
					<feMerge>
						<feMergeNode in="shape" />
						<feMergeNode in="edge" />
					</feMerge>
				{/if}
			</filter>
		</defs>
		<g bind:this={portalEl} fill={fill} filter="url(#{filterId})"></g>
	</svg>
	{@render children?.()}
</div>
