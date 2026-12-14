<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface TiltCardProps {
		/** Tilt range edge to edge, in degrees, so each edge leans half of it. Default: 12 */
		max?: number;
		/** Shows a soft highlight that follows the pointer. Default: true */
		glare?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_MOUSE } from '../../ease';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { children, max = 12, glare = true, class: className }: TiltCardProps = $props();

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	// Decorative cursor-follow: skip on touch (phantom hover) and reduced motion.
	const enabled = $derived(!reduce.current && canHover.current);

	let el = $state<HTMLDivElement | null>(null);
	const opts = {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	};
	const rx = new Spring(0, opts);
	const ry = new Spring(0, opts);
	let gx = $state(50);
	let gy = $state(50);

	function onMove(e: MouseEvent) {
		if (!el || !enabled) return;
		const rect = el.getBoundingClientRect();
		const px = (e.clientX - rect.left) / rect.width;
		const py = (e.clientY - rect.top) / rect.height;
		ry.target = (px - 0.5) * max;
		rx.target = (0.5 - py) * max;
		gx = px * 100;
		gy = py * 100;
	}

	function onLeave() {
		rx.target = 0;
		ry.target = 0;
	}

	// Pointer listeners attach imperatively: the card is a decorative surface
	// for its (possibly interactive) children and must not become interactive itself.
	$effect(() => {
		if (!el) return;
		el.addEventListener('mousemove', onMove);
		el.addEventListener('mouseleave', onLeave);
		return () => {
			el?.removeEventListener('mousemove', onMove);
			el?.removeEventListener('mouseleave', onLeave);
		};
	});
</script>

<div
	bind:this={el}
	style="transform: perspective(1000px) rotateX({rx.current}deg) rotateY({ry.current}deg); transform-style: preserve-3d;"
	class={cn('relative overflow-hidden rounded-2xl will-change-transform', className)}
>
	{@render children?.()}
	{#if glare && enabled}
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 opacity-15"
			style="background: radial-gradient(circle at {gx}% {gy}%, var(--foreground), transparent 50%);"
		></div>
	{/if}
</div>
