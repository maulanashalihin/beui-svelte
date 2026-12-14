<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { ScrollTarget } from './smooth-scroll.svelte';

	export interface ScrollToProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Where to scroll: px offset, selector string or element. */
		to: ScrollTarget;
		/** Extra px offset from the target (e.g. to clear a sticky header). */
		offset?: number;
		/** Override the ease duration in seconds. */
		duration?: number;
		/** Classes merged onto the button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';
	import { useSmoothScroll } from './smooth-scroll.svelte';

	let {
		to,
		offset,
		duration,
		children,
		class: className,
		onclick,
		...rest
	}: ScrollToProps = $props();

	const { scrollTo } = useSmoothScroll();
</script>

<!-- Button that smooth-scrolls to a target via the active SmoothScroll provider
	(or native scroll as a fallback). Respects reduced motion — jumps instantly. -->
<button
	type="button"
	onclick={(e) => {
		onclick?.(e);
		if (!e.defaultPrevented) scrollTo(to, { offset, duration });
	}}
	class={cn(className)}
	{...rest}
>
	{@render children?.()}
</button>
