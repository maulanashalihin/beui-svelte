<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ExpandableTabsItem } from './expandable-tabs.svelte';

	export interface ExpandableTabsButtonProps {
		/** The tab this button toggles. */
		item: ExpandableTabsItem;
		/** Whether this tab is the active one. */
		active: boolean;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** The button's width while active, in px. */
		expandedWidth: number;
		/** The measured label width in px (0 until measured). */
		labelWidth: number;
		/** Classes for the tab button. */
		tabClass?: string;
		/** Classes added to the active tab button. */
		activeTabClass?: string;
		/** Classes for the icon wrapper. */
		iconClass?: string;
		/** Classes for the label. */
		labelClass?: string;
		/** Classes for the highlight behind the active tab. */
		pillClass?: string;
		/** Called when the button is pressed. */
		onSelect: () => void;
	}

	const TAB_W = 32;
	// The tab bar's switch spring (0.46s / 0.04 bounce) and the label's open
	// spring (0.38s / 0.03), converted to Svelte's per-frame spring model:
	// ω = 2π/duration, ζ from the overshoot, k = (ω/60)², c = 2ζ(ω/60).
	const TAB_CHANGE_SPRING = { stiffness: 0.0518, damping: 0.326 };
	const LABEL_OPEN = { stiffness: 0.0759, damping: 0.411 };
	const LABEL_GAP = 7;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cn } from '../../utils';

	let {
		item,
		active,
		reduce,
		expandedWidth,
		labelWidth,
		tabClass,
		activeTabClass,
		iconClass,
		labelClass,
		pillClass,
		onSelect
	}: ExpandableTabsButtonProps = $props();

	const widthSpring = new Spring(untrack(() => (active ? expandedWidth : TAB_W)), {
		...TAB_CHANGE_SPRING
	});
	const labelSpring = new Spring(untrack(() => (active ? labelWidth : 0)), {
		...LABEL_OPEN
	});
	const labelML = new Spring(untrack(() => (active ? LABEL_GAP : 0)), {
		...LABEL_OPEN
	});

	$effect(() => {
		const target = active ? expandedWidth : TAB_W;
		if (reduce) void widthSpring.set(target, { instant: true });
		else widthSpring.target = target;
	});

	$effect(() => {
		const wTarget = active ? labelWidth : 0;
		const mlTarget = active ? LABEL_GAP : 0;
		if (reduce) {
			void labelSpring.set(wTarget, { instant: true });
			void labelML.set(mlTarget, { instant: true });
			return;
		}
		labelSpring.target = wTarget;
		labelML.target = mlTarget;
	});

	const labelProgress = $derived.by(() => {
		if (labelWidth <= 0) return active ? 1 : 0;
		return Math.min(1, Math.max(0, labelSpring.current / labelWidth));
	});
</script>

<button
	type="button"
	role="tab"
	aria-selected={active}
	aria-label={item.label}
	onclick={onSelect}
	style="width: {widthSpring.current}px;"
	class={cn(
		'relative isolate flex h-9 min-w-8 shrink-0 items-center justify-center overflow-hidden rounded-[18px] px-2 text-sm font-medium outline-none',
		'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
		active && 'min-w-0 justify-start pl-2.5 pr-4',
		active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
		tabClass,
		active && activeTabClass
	)}
>
	{#if active}
		<span
			class={cn('absolute inset-0 -z-10 rounded-[18px] bg-foreground/10', pillClass)}
		></span>
	{/if}
	<span class={cn('grid shrink-0 place-items-center', iconClass)}>
		{@render item.icon()}
	</span>
	<span
		aria-hidden="true"
		style="width: {labelSpring.current}px; margin-left: {labelML.current}px; opacity: {labelProgress}; filter: blur({(1 - labelProgress) * 3}px);"
		class={cn('inline-block overflow-hidden whitespace-nowrap', labelClass)}
	>
		{item.label}
	</span>
</button>
