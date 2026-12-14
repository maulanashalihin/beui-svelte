<script lang="ts" module>
	import type { ButtonProps } from './button-base.svelte';

	export interface MetallicButtonProps extends Omit<ButtonProps, 'ripple' | 'variant'> {
		/** Stops the traveling reflection while preserving the chrome rim. */
		paused?: boolean;
	}
</script>

<script lang="ts">
	import { EASE_IN_OUT_CSS, EASE_OUT_CSS } from '../../../ease-css';
	import Button from './button-base.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		size = 'md',
		paused = false,
		class: className,
		children,
		onmouseenter,
		onmouseleave,
		...rest
	}: MetallicButtonProps = $props();

	const reduce = useReducedMotion();
	const still = $derived(paused || reduce.current);
	let hovered = $state(false);
</script>

<!--
	The rim and highlight drift separately so the material stays quiet and
	reflective. One quick sweep on hover; leaving resets it instantly (both
	ends sit outside the button, so the jump is invisible).
-->
<Button
	variant="ghost"
	{size}
	onmouseenter={(e) => {
		hovered = true;
		onmouseenter?.(e);
	}}
	onmouseleave={(e) => {
		hovered = false;
		onmouseleave?.(e);
	}}
	class={cn(
		'group relative isolate overflow-hidden border-0 bg-transparent text-foreground',
		'hover:bg-transparent hover:text-foreground',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
		'shadow-[0_8px_22px_rgba(0,0,0,0.16)]',
		size === 'icon' && 'rounded-full',
		className
	)}
	{...rest}
>
	<span
		aria-hidden="true"
		class="metallic-drift pointer-events-none absolute inset-y-0 left-[-18%] z-0 w-[136%] rounded-[inherit] bg-[linear-gradient(105deg,#111_0%,#737373_14%,#fafafa_26%,#525252_38%,#0a0a0a_50%,#a3a3a3_64%,#fff_75%,#404040_87%,#111_100%)]"
		style={still
			? ''
			: `animation: beui-metallic-drift 8s ${EASE_IN_OUT_CSS} infinite;`}
	></span>

	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-y-0 left-[-58%] z-[1] w-[52%] -skew-x-12 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5)_48%,transparent)] opacity-50 blur-[3px] mix-blend-screen"
		style="transform: translateX({still ? 0 : hovered ? 310 : 0}%); transition: {still
			? 'none'
			: hovered
				? `transform 0.9s ${EASE_OUT_CSS}`
				: 'none'};"
	></span>

	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-[2px] z-[2] rounded-[inherit] bg-background transition-colors group-hover:bg-muted/40"
	></span>

	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-[2px] z-[3] rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.16)]"
	></span>

	<span class="relative z-10 inline-flex items-center justify-center gap-2">
		{@render children?.()}
	</span>
</Button>

<style>
	@keyframes beui-metallic-drift {
		0%,
		100% {
			transform: translateX(0%);
		}
		50% {
			transform: translateX(13%);
		}
	}
</style>
