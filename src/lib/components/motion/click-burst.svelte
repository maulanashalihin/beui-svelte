<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ClickBurstProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** The element to burst from: a checkbox, a button, a card. Its own clicks still work. */
		children?: Snippet;
		/** Whether a click bursts right now, e.g. only when a task is being checked, not unchecked. Default: true */
		enabled?: boolean;
		/** Where the burst starts: the click point, or the wrapper's centre. Keyboard clicks always use the centre. Default: "pointer" */
		origin?: 'pointer' | 'center';
		/** How many pieces fly out. Default: 12 */
		count?: number;
		/** How far the pieces fly, in px. Default: 34 */
		spread?: number;
		/** Piece colours, any CSS colour. Default: green, amber, sky and the theme's primary colour */
		colors?: string[];
		/** Classes merged onto the root element. */
		class?: string;
	}

	type Piece = {
		id: number;
		x: number;
		y: number;
		star: boolean;
		size: number;
		spin: number;
		color: string;
		delay: number;
	};

	type Burst = { id: number; x: number; y: number; pieces: Piece[] };

	const COLORS = ['#10b981', '#f59e0b', '#38bdf8', 'var(--primary)'];
	// A burst is removed once its slowest piece has finished.
	const LIFETIME_MS = 760;
	// A four-point star with concave sides, drawn in a 24 box.
	const STAR =
		'M12 0C12.6 7.4 16.6 11.4 24 12C16.6 12.6 12.6 16.6 12 24C11.4 16.6 7.4 12.6 0 12C7.4 11.4 11.4 7.4 12 0Z';

	function makePieces(count: number, spread: number, colors: string[]): Piece[] {
		return Array.from({ length: count }, (_, index) => {
			// Even angles with a little jitter, so the burst is round but not mechanical.
			const angle = (index / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
			const distance = spread * (0.55 + Math.random() * 0.55);
			const star = index % 3 !== 2;
			return {
				id: index,
				x: Math.cos(angle) * distance,
				y: Math.sin(angle) * distance,
				star,
				size: star ? 7 + Math.random() * 4 : 3 + Math.random() * 1.5,
				spin: (Math.random() - 0.5) * 160,
				color: colors[index % colors.length]!,
				delay: Math.random() * 0.06
			};
		});
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		enabled = true,
		origin = 'pointer',
		count = 12,
		spread = 34,
		colors = COLORS,
		class: className,
		onclick,
		...rest
	}: ClickBurstProps = $props();

	const reduce = useReducedMotion();
	let bursts = $state<Burst[]>([]);
	let nextId = 0;
	let timers: ReturnType<typeof setTimeout>[] = [];

	$effect(() => {
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});

	function fire(event: MouseEvent & { currentTarget: HTMLSpanElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		// A click from the keyboard has no pointer position (detail 0).
		const fromPointer = origin === 'pointer' && event.detail > 0;
		const x = fromPointer ? event.clientX - box.left : box.width / 2;
		const y = fromPointer ? event.clientY - box.top : box.height / 2;
		const id = nextId++;
		bursts = [...bursts, { id, x, y, pieces: makePieces(count, spread, colors) }];
		timers.push(
			setTimeout(() => {
				bursts = bursts.filter((burst) => burst.id !== id);
			}, LIFETIME_MS)
		);
	}
</script>

<!--
	Wraps any clickable element and throws a small burst of stars and dots from
	the point you click: a moment of delight on a check, a like or a save.
	The child keeps its own behaviour; the burst is drawn on top, takes no
	pointer events and is hidden from assistive technology. Nothing is drawn
	with reduced motion.
-->
<span
	{...rest}
	onclick={(event) => {
		onclick?.(event);
		if (enabled && !reduce.current && !event.defaultPrevented)
			fire(event as MouseEvent & { currentTarget: HTMLSpanElement });
	}}
	class={cn('relative inline-flex', className)}
>
	{@render children?.()}
	<span aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-visible">
		{#each bursts as burst (burst.id)}
			<span class="absolute" style="left: {burst.x}px; top: {burst.y}px;">
				{#each burst.pieces as piece (piece.id)}
					<span
						class="cb-piece absolute"
						style="width: {piece.size}px; height: {piece.size}px; left: {-piece.size /
							2}px; top: {-piece.size / 2}px; color: {piece.color}; --cbx: {piece.x}px; --cby: {piece.y}px; --cbspin: {piece.spin}deg; animation-delay: {piece.delay}s;"
					>
						{#if piece.star}
							<svg
								aria-hidden="true"
								viewBox="0 0 24 24"
								class="size-full"
								fill="currentColor"
							>
								<path d={STAR} />
							</svg>
						{:else}
							<span class="block size-full rounded-full bg-current"></span>
						{/if}
					</span>
				{/each}
			</span>
		{/each}
	</span>
</span>

<style>
	/* Out fast and fading as they slow: a pop, not a drift. Each axis runs on
	   its own CSS property so the travel keeps the single ease-out curve. */
	.cb-piece {
		animation:
			beui-cb-travel 0.6s cubic-bezier(0.16, 1, 0.3, 1) both,
			beui-cb-rotate 0.6s cubic-bezier(0.16, 1, 0.3, 1) both,
			beui-cb-scale 0.6s cubic-bezier(0.16, 1, 0.3, 1) both,
			beui-cb-fade 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-cb-travel {
		from {
			translate: 0 0;
		}
		to {
			translate: var(--cbx) var(--cby);
		}
	}
	@keyframes beui-cb-rotate {
		from {
			rotate: 0deg;
		}
		to {
			rotate: var(--cbspin);
		}
	}
	@keyframes beui-cb-scale {
		0% {
			scale: 0.4;
		}
		50% {
			scale: 1;
		}
		100% {
			scale: 0.5;
		}
	}
	@keyframes beui-cb-fade {
		0% {
			opacity: 0;
		}
		50% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cb-piece {
			animation: none;
		}
	}
</style>
