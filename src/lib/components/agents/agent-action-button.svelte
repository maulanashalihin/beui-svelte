<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface AgentActionButtonProps {
		/** Accessible name and tooltip text. */
		label: string;
		/** Set for toggle actions; exposed as `aria-pressed`. */
		active?: boolean;
		/** Called when the button is pressed. */
		onclick: () => void;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { label, active, onclick, class: className, children }: AgentActionButtonProps = $props();

	const reduce = useReducedMotion();
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.95 : 1;
	});
</script>

{#snippet tip()}
	{label}
{/snippet}

<Tooltip content={tip} side="top">
	<button
		type="button"
		aria-label={label}
		aria-pressed={active}
		{onclick}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		onpointercancel={() => (pressed = false)}
		class={cn(
			// A foreground tint, not bg-muted: muted is the bubble colour, so a
			// muted hover would vanish inside a soft bubble.
			'grid size-7 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
			active && 'bg-foreground/[0.06] text-foreground',
			className
		)}
		style="transform: scale({pressScale.current});"
	>
		{@render children?.()}
	</button>
</Tooltip>
