<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MagneticProps {
		children?: Snippet;
		/** Magnetic pull strength. Default 0.35. */
		strength?: number;
		/** Classes merged onto the magnetic wrapper. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_MOUSE } from '../../ease';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { children, strength = 0.35, class: className }: MagneticProps = $props();

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	// Decorative cursor-follow: skip on touch (phantom hover) and reduced motion.
	const enabled = $derived(!reduce.current && canHover.current);

	const opts = {
		stiffness: SPRING_MOUSE.stiffness / SPRING_MOUSE.mass,
		damping: SPRING_MOUSE.damping / SPRING_MOUSE.mass
	};
	const x = new Spring(0, opts);
	const y = new Spring(0, opts);

	let el = $state<HTMLDivElement | null>(null);

	function onMove(e: MouseEvent) {
		if (!el || !enabled) return;
		const rect = el.getBoundingClientRect();
		x.target = (e.clientX - rect.left - rect.width / 2) * strength;
		y.target = (e.clientY - rect.top - rect.height / 2) * strength;
	}

	function onLeave() {
		x.target = 0;
		y.target = 0;
	}

	// Pointer listeners attach imperatively: the wrapper is decorative and
	// must not become an interactive element for assistive tech.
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
	style="transform: translate3d({x.current}px, {y.current}px, 0);"
	class={cn('inline-block', className)}
>
	{@render children?.()}
</div>
