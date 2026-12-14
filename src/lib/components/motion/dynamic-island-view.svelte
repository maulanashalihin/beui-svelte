<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DynamicIslandViewProps {
		/** Matches the parent `view` prop when active. */
		id: string;
		/** Classes merged onto the view's content wrapper. Default padding: px-6 py-4 */
		class?: string;
		children?: Snippet;
	}

	// Content physics (0.8s / 0.35 bounce) converted to Svelte's per-frame
	// spring model - see dynamic-island.svelte.
	const CONTENT_SPRING = { stiffness: 0.0171, damping: 0.083 };
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { DYNAMIC_ISLAND_KEY, type DynamicIslandContextValue } from './dynamic-island.svelte';

	let { id, class: className, children }: DynamicIslandViewProps = $props();

	const ctx = getContext<DynamicIslandContextValue>(DYNAMIC_ISLAND_KEY);
	if (!ctx)
		throw new Error('DynamicIslandView must be used inside <DynamicIsland>');

	const reduce = useReducedMotion();
	const active = $derived(ctx.view === id);

	// One spring drives transform, opacity and blur together on enter; the exit
	// is a fast ease-out tween from wherever the enter spring had got to, with
	// the slot popped out of layout so the sizer measures the entering view.
	const enterSpring = new Spring(untrack(() => (ctx.view === id ? 1 : 0)), {
		...CONTENT_SPRING
	});
	const fade = new Tween(untrack(() => (ctx.view === id ? 1 : 0)), {
		duration: 150,
		easing: easeOut
	});
	const exitProg = new Tween(1, { duration: 80, easing: easeOut });
	let mounted = $state(untrack(() => ctx.view === id));

	let prevActive = untrack(() => ctx.view === id);
	$effect(() => {
		const isActive = active;
		if (isActive === prevActive) return;
		prevActive = isActive;
		if (isActive) {
			mounted = true;
			if (reduce.current) {
				void fade.set(1, { duration: 150, easing: easeOut });
			} else {
				void enterSpring.set(untrack(() => exitProg.current), { instant: true });
				enterSpring.target = 1;
			}
			return;
		}
		if (reduce.current) void fade.set(0, { duration: 100, easing: easeOut });
		void exitProg.set(untrack(() => enterSpring.current), { duration: 0 });
		void exitProg.set(0, { duration: reduce.current ? 100 : 80, easing: easeOut });
		const timer = setTimeout(() => (mounted = false), 120);
		return () => clearTimeout(timer);
	});

	// Anchored to the pill line: content unfurls downward out of it and is
	// sucked back up into it.
	const enterStyle = $derived.by(() => {
		if (reduce.current) return `opacity: ${fade.current};`;
		const p = enterSpring.current;
		return `opacity: ${Math.min(1, Math.max(0, p))}; transform: translateY(${(1 - p) * -8}px) scale(${0.9 + 0.1 * p}); filter: blur(${Math.max(0, (1 - p) * 5)}px);`;
	});
	const exitStyle = $derived.by(() => {
		const p = exitProg.current;
		if (reduce.current) return `opacity: ${p};`;
		return `opacity: ${p}; transform: translateY(${-(1 - p) * 6}px) scale(${0.9 + 0.1 * p}); filter: blur(0px);`;
	});
</script>

{#if mounted}
	<div
		aria-hidden={!active || undefined}
		inert={!active || undefined}
		style="{active ? enterStyle : exitStyle} transform-origin: top center;"
		class={cn(
			'flex items-center justify-center px-6 py-4',
			!active && 'absolute left-0 top-0',
			className
		)}
	>
		{@render children?.()}
	</div>
{/if}
