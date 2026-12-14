<script lang="ts" module>
	export interface LineChartPlaceholderProps {
		/** Ids for the pulse mask, travelling band gradient and shared edge-fade mask. */
		ids: { pulse: string; band: string; mask: string };
		/** Left edge of the plot area, in px. */
		left: number;
		/** Plot area width, in px. */
		width: number;
		/** Top of the plot area, in px. */
		top: number;
		/** Plot area height, in px. */
		height: number;
		/** Stroke width in px. */
		strokeWidth: number;
		/** Whether reduced motion is active (the placeholder only pulses). */
		reduce: boolean;
	}

	const PLACEHOLDER_SAMPLES = 16;
</script>

<script lang="ts">
	import { easeOut } from '../../../easing';
	import { linePath } from '../xy/path';

	let { ids, left, width, top, height, strokeWidth, reduce }: LineChartPlaceholderProps = $props();

	// A calm, slightly rising wave: reads as "a line goes here", not as data.
	const d = $derived(
		linePath(
			Array.from({ length: PLACEHOLDER_SAMPLES }, (_, i) => {
				const t = i / (PLACEHOLDER_SAMPLES - 1);
				return {
					x: left + t * width,
					y: top + height * (0.62 - t * 0.18 + Math.sin(t * Math.PI * 3) * 0.07)
				};
			}),
			'monotone'
		)
	);
	const band = $derived(Math.max(80, width * 0.28));

	function fadeInOut(
		_node: Element,
		params: { duration: number }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: params.duration,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}`
		};
	}
</script>

<g
	class="text-muted-foreground"
	in:fadeInOut={{ duration: 200 }}
	out:fadeInOut={{ duration: 120 }}
>
	<defs>
		<linearGradient id={ids.band} x1="0" x2="1" y1="0" y2="0">
			<stop offset={0} stop-color="white" stop-opacity={0} />
			<stop offset={0.5} stop-color="white" />
			<stop offset={1} stop-color="white" stop-opacity={0} />
		</linearGradient>
		<mask
			id={ids.pulse}
			maskUnits="userSpaceOnUse"
			x={left - band}
			y={0}
			width={width + band * 2}
			height={top * 2 + height}
		>
			<rect
				class="placeholder-pulse"
				x={0}
				y={0}
				width={band}
				height={top * 2 + height}
				fill={`url(#${ids.band})`}
				style="--beui-ph-from: {left - band}px; --beui-ph-to: {left + width}px"
			/>
		</mask>
	</defs>
	<!-- Shares the plot's edge fade, so the handoff to real lines keeps its silhouette. -->
	<g mask="url(#{ids.mask})">
		<path
			d={d}
			fill="none"
			stroke="currentColor"
			stroke-width={strokeWidth}
			stroke-linecap="round"
			stroke-opacity={reduce ? undefined : 0.22}
			class={reduce ? 'placeholder-breathe' : undefined}
		/>
		{#if !reduce}
			<path
				d={d}
				fill="none"
				stroke="currentColor"
				stroke-opacity={0.75}
				stroke-width={strokeWidth}
				stroke-linecap="round"
				mask="url(#{ids.pulse})"
			/>
		{/if}
	</g>
</g>

<style>
	.placeholder-pulse {
		animation: beui-line-placeholder-travel 1.95s linear infinite;
	}
	@keyframes beui-line-placeholder-travel {
		0% {
			transform: translateX(var(--beui-ph-from));
		}
		82% {
			transform: translateX(var(--beui-ph-to));
		}
		100% {
			transform: translateX(var(--beui-ph-to));
		}
	}
	.placeholder-breathe {
		animation: beui-line-placeholder-breathe 1.8s ease-in-out infinite;
	}
	@keyframes beui-line-placeholder-breathe {
		0%,
		100% {
			stroke-opacity: 0.22;
		}
		50% {
			stroke-opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.placeholder-pulse,
		.placeholder-breathe {
			animation: none;
		}
	}
</style>
