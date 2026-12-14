<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface IconButtonProps {
		/** Called when the button is pressed. */
		onClick: () => void;
		/** Accessible name for the button. */
		label: string;
		/** Blocks pressing and dims the button. Default: false */
		disabled?: boolean;
		/** Whether the control this button opens is expanded. */
		expanded?: boolean;
		/** Classes merged onto the button element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		onClick,
		label,
		disabled = false,
		expanded,
		class: className,
		children
	}: IconButtonProps = $props();

	const reduce = useReducedMotion();
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);

	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.86 : 1;
	});
</script>

<button
	type="button"
	aria-label={label}
	aria-expanded={expanded}
	{disabled}
	onclick={onClick}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	class={cn(
		'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40',
		className
	)}
	style="transform: scale({scale.current});"
>
	{@render children?.()}
</button>
