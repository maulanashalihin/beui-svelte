<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MarqueeProps {
		/** Direction the content scrolls. Default: "left" */
		direction?: 'left' | 'right' | 'up' | 'down';
		/** Seconds for one full loop, so higher is slower. Default: 30 */
		speed?: number;
		/** Pauses scrolling while the pointer is over it. Default: true */
		pauseOnHover?: boolean;
		/** CSS length between items and between the repeated tracks. Default: "1rem" */
		gap?: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Fades the leading and trailing edges with a mask. Default: true */
		fade?: boolean;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let {
		children,
		direction = 'left',
		speed = 30,
		pauseOnHover = true,
		gap = '1rem',
		class: className,
		fade = true
	}: MarqueeProps = $props();

	const vertical = $derived(direction === 'up' || direction === 'down');
	const reverse = $derived(direction === 'right' || direction === 'down');
</script>

<div
	class={cn(
		'group relative flex overflow-hidden',
		vertical ? 'flex-col' : 'flex-row',
		fade &&
			!vertical &&
			'[mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]',
		fade &&
			vertical &&
			'[mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]',
		className
	)}
	style="--gap: {gap}; gap: {gap};"
>
	{#each [0, 1] as dup (dup)}
		<div
			aria-hidden={dup === 1}
			inert={dup === 1}
			style="animation-duration: {speed}s; animation-direction: {reverse
				? 'reverse'
				: 'normal'}; gap: {gap};"
			class={cn(
				'marquee-track flex shrink-0 items-center',
				vertical ? 'animate-marquee-vertical flex-col' : 'animate-marquee flex-row',
				pauseOnHover && 'group-hover:[animation-play-state:paused]'
			)}
		>
			{@render children?.()}
		</div>
	{/each}
</div>

<style>
	@media (prefers-reduced-motion: reduce) {
		.marquee-track {
			animation: none;
		}
	}
</style>
