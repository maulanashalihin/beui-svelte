<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TooltipTiming } from './tooltip-state.svelte';

	export interface TooltipProviderProps extends Partial<TooltipTiming> {
		/** Shared timing for every tooltip inside it. Optional: tooltips work without one. */
		delay?: number;
		/** Delay before hiding once the pointer has left (ms). */
		closeDelay?: number;
		/** After one tooltip closes, others open instantly for this long (ms). */
		skipDelay?: number;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, setContext, untrack } from 'svelte';
	import { DEFAULT_TIMING, TOOLTIP_TIMING_KEY } from './tooltip-state.svelte';
	import type { TooltipTiming as Timing } from './tooltip-state.svelte';

	let { delay, closeDelay, skipDelay, children }: TooltipProviderProps = $props();

	const parent = getContext<Timing>(TOOLTIP_TIMING_KEY) ?? DEFAULT_TIMING;
	const timing = $state<Timing>(untrack(() => ({
		delay: delay ?? parent.delay,
		closeDelay: closeDelay ?? parent.closeDelay,
		skipDelay: skipDelay ?? parent.skipDelay
	})));

	$effect(() => {
		timing.delay = delay ?? parent.delay;
		timing.closeDelay = closeDelay ?? parent.closeDelay;
		timing.skipDelay = skipDelay ?? parent.skipDelay;
	});

	setContext(TOOLTIP_TIMING_KEY, timing);
</script>

{@render children?.()}
