<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface TabsContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** The trigger value that shows this panel. */
		value: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	function panelTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 180 : 180,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { TABS_KEY, type TabsContextValue } from './tabs.svelte';

	let { value, children, class: className, ...rest }: TabsContentProps = $props();

	const ctx = getContext<TabsContextValue>(TABS_KEY);
	if (!ctx) throw new Error('TabsContent must be used inside <Tabs>');

	const reduce = useReducedMotion();
	const active = $derived(ctx.value === value);

	$effect(() => {
		ctx.registerPanel(value);
		return () => ctx.unregisterPanel(value);
	});
</script>

<!--
	Inactive panels stay mounted but hidden, so their content (e.g. source
	code) is present in the server-rendered HTML for crawlers and assistive
	tech, instead of being dropped from the DOM.
-->
{#if active}
	<div
		{...rest}
		id={ctx.panelId(value)}
		role="tabpanel"
		aria-labelledby={ctx.tabId(value)}
		tabindex={0}
		in:panelTransition={{ reduce: reduce.current }}
		class={cn(
			'mt-4 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
			className
		)}
	>
		{@render children?.()}
	</div>
{:else}
	<div
		{...rest}
		id={ctx.panelId(value)}
		role="tabpanel"
		aria-labelledby={ctx.tabId(value)}
		hidden
		class={className}
	>
		{@render children?.()}
	</div>
{/if}
