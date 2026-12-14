<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';

	export type BouncyAccordionItem = {
		/** Unique key, used as the accordion's open value. */
		id: string;
		/** Text on the trigger row, cut off with an ellipsis when long. */
		title: string | Snippet;
		/** Body revealed when the row opens. Without it the row has no panel. */
		description?: string | Snippet;
		/** Icon shown before the title. Omitted when not set. */
		icon?: string | Snippet;
		/** Dims the row and blocks its trigger. */
		disabled?: boolean;
	};

	export type BouncyAccordionClassNames = {
		/** Classes for the outer wrapper. */
		root?: string;
		/** Classes for each row's card. */
		item?: string;
		/** Classes for each row's trigger button. */
		trigger?: string;
		/** Classes for the icon wrapper in the trigger. */
		icon?: string;
		/** Classes for the title in the trigger. */
		title?: string;
		/** Classes for the chevron that turns when the row opens. */
		chevron?: string;
		/** Classes for the collapsible panel. */
		content?: string;
		/** Classes for the description text inside the panel. */
		description?: string;
	};

	export interface BouncyAccordionProps {
		/** Rows to render, each with an id, title and optional description. */
		items: BouncyAccordionItem[];
		/** Id of the open item, or null for none (`bind:value`). */
		value?: string | null;
		/** Id of the item open at first when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the open item's id, or null when all close. */
		onValueChange?: (value: string | null) => void;
		/** Lets the open item close when its trigger is pressed again. Default: true */
		collapsible?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for the root, items, triggers, icons, titles, chevrons and content. */
		classNames?: BouncyAccordionClassNames;
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import BouncyAccordionRow from './bouncy-accordion-row.svelte';

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		collapsible = true,
		class: className,
		classNames
	}: BouncyAccordionProps = $props();

	const reduce = useReducedMotion();
	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));

	let internalValue = $state<string | null>(untrack(() => defaultValue));
	const activeValue = $derived(valueProp === undefined ? internalValue : valueProp);
	const activeIndex = $derived(items.findIndex((item) => item.id === activeValue));

	// The item that closed in the latest change, tracked so rows below it
	// pick the close curve in the same commit.
	let previousValue = $state(untrack(() => activeValue));
	let closedValue = $state<string | null>(null);
	$effect(() => {
		if (previousValue !== activeValue) {
			closedValue = previousValue;
			previousValue = activeValue;
		}
	});
	const closedIndex = $derived(items.findIndex((item) => item.id === closedValue));

	function setActiveValue(next: string | null) {
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	function toggleItem(id: string) {
		if (activeValue === id) {
			if (collapsible) setActiveValue(null);
			return;
		}
		setActiveValue(id);
	}
</script>

<div class={cn('w-full', className, classNames?.root)}>
	{#each items as item, index (item.id)}
		{@const open = activeValue === item.id}
		{@const previousIsOpen = activeIndex === index - 1}
		{@const nextIsOpen = activeIndex === index + 1}
		{@const startsGroup = open || index === 0 || previousIsOpen}
		{@const endsGroup = open || index === items.length - 1 || nextIsOpen}
		{@const separatedFromPrevious = index > 0 && (open || previousIsOpen)}
		<BouncyAccordionRow
			{item}
			{open}
			closing={closedIndex !== -1 && index >= closedIndex}
			{startsGroup}
			{endsGroup}
			{separatedFromPrevious}
			contentId={`${baseId}-${item.id}-content`}
			triggerId={`${baseId}-${item.id}-trigger`}
			reduce={reduce.current}
			{classNames}
			onToggle={() => toggleItem(item.id)}
		/>
	{/each}
</div>
