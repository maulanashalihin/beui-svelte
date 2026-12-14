<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface TabsTriggerProps
		extends Omit<HTMLButtonAttributes, 'class' | 'value'> {
		/** The tab's value, matched against the group's. */
		value: string;
		/** An icon before the label, such as a Lucide icon component. */
		icon?: Snippet;
		/** Classes merged onto the selection indicator (pill/underline). */
		indicatorClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { getContext, untrack } from 'svelte';
	import { SPRING_SWAP } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { TABS_KEY, type TabsContextValue } from './tabs.svelte';

	let {
		value,
		icon,
		indicatorClass,
		children,
		class: className,
		onclick,
		disabled,
		...rest
	}: TabsTriggerProps = $props();

	const ctx = getContext<TabsContextValue>(TABS_KEY);
	if (!ctx) throw new Error('TabsTrigger must be used inside <Tabs>');

	const reduce = useReducedMotion();
	const active = $derived(ctx.value === value);
	const isDisabled = $derived(Boolean(disabled));

	$effect(() => {
		ctx.registerTab(value, isDisabled);
		return () => ctx.unregisterTab(value);
	});

	const a11yCtrls = $derived(ctx.panels.has(value) ? ctx.panelId(value) : undefined);
	const tabIndex = $derived(!isDisabled && (ctx.tabStop === null || ctx.tabStop === value) ? 0 : -1);

	// Selected-only icon: width springs open on the selected tab.
	const iconW = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	const iconMR = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	let iconEl = $state<HTMLSpanElement | null>(null);
	$effect(() => {
		if (ctx.icons !== 'selected') return;
		const w = iconEl?.scrollWidth ?? 0;
		iconW.target = active ? w : 0;
		iconMR.target = active ? 6 : 0;
		if (reduce.current) {
			void iconW.set(active ? w : 0, { instant: true });
			void iconMR.set(active ? 6 : 0, { instant: true });
		}
	});

	const initialClip = untrack(() => (active ? 'inset(0)' : 'inset(0 100% 0 0)'));
</script>

{#snippet iconSlot()}
	{#if icon}
		{#if ctx.icons === 'always'}
			<span aria-hidden="true" class="mr-1.5 inline-flex shrink-0 items-center">
				{@render icon()}
			</span>
		{:else}
			<span
				bind:this={iconEl}
				aria-hidden="true"
				data-tabs-icon=""
				class="inline-flex shrink-0 items-center justify-center overflow-hidden"
				style="width: {iconW.current}px; margin-right: {iconMR.current}px; opacity: {active ? 1 : 0}; transform: scale({active ? 1 : 0.6});"
			>
				{@render icon()}
			</span>
		{/if}
	{/if}
{/snippet}

{#snippet triggerContent()}
	{@render iconSlot()}
	{@render children?.()}
{/snippet}

{#if ctx.variant === 'underline'}
	<button
		{...rest}
		type="button"
		role="tab"
		id={ctx.tabId(value)}
		aria-selected={active}
		aria-controls={a11yCtrls}
		tabindex={tabIndex}
		disabled={isDisabled}
		data-tabs-value={value}
		onclick={(event) => {
			onclick?.(event);
			if (!event.defaultPrevented) ctx.setValue(value);
		}}
		class={cn(
			'relative isolate inline-flex min-h-[44px] shrink-0 items-center px-3 pt-1 pb-2.5 -mb-px text-sm font-medium whitespace-nowrap transition-colors',
			// Drawn inside the tab, so the scrolling tab list cannot clip it.
			'rounded-lg outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-muted-foreground',
			active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
			className
		)}
	>
		{@render triggerContent()}
	</button>
{:else}
	<div class="shrink-0">
		<button
			{...rest}
			type="button"
			role="tab"
			id={ctx.tabId(value)}
			aria-selected={active}
			aria-controls={a11yCtrls}
			tabindex={tabIndex}
			disabled={isDisabled}
			data-tabs-value={value}
			onclick={(event) => {
				onclick?.(event);
				if (!event.defaultPrevented) ctx.setValue(value);
			}}
			class={cn(
				'relative z-10 inline-flex items-center justify-center rounded-full bg-transparent px-3.5 py-1.5 text-sm font-medium whitespace-nowrap outline-none',
				// The selection pill shows which tab is chosen, not which has focus,
				// so keyboard focus gets its own mark, drawn inside the tab so the
				// scrolling tab list cannot clip it.
				'focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-muted-foreground',
				'rounded-full text-muted-foreground hover:text-foreground',
				className
			)}
		>
			{@render triggerContent()}
			<span
				data-tabs-label=""
				aria-hidden="true"
				inert
				class="pointer-events-none absolute inset-0 inline-flex items-center justify-center text-primary-foreground [gap:inherit] [padding:inherit]"
				style="clip-path: {initialClip};"
			>
				{@render triggerContent()}
			</span>
		</button>
	</div>
{/if}
