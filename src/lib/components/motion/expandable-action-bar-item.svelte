<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type {
		ExpandableActionBarItem,
		ExpandableActionBarSize
	} from './expandable-action-bar.svelte';

	export interface ExpandableActionBarItemProps {
		/** The action this button runs. */
		item: ExpandableActionBarItem;
		/** Height and spacing of the bar. */
		size: ExpandableActionBarSize;
		/** Whether labels are shown. */
		expanded: boolean;
		/** Whether this item carries the highlight pill. */
		highlighted: boolean;
		/** Whether this item is marked active. */
		active: boolean;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Classes for the action button. */
		itemClass?: string;
		/** Classes added to the active action button. */
		activeItemClass?: string;
		/** Classes for the icon wrapper. */
		iconClass?: string;
		/** Classes for the expanding label. */
		labelClass?: string;
		/** Classes for the badge. */
		badgeClass?: string;
		/** Classes for the shortcut hint. */
		shortcutClass?: string;
		/** Replaces the item's content with custom content. */
		renderItem?: Snippet<
			[ExpandableActionBarItem, { expanded: boolean; active: boolean }]
		>;
		/** Pointer entered this button. */
		onItemPointerEnter: (event: PointerEvent) => void;
		/** Pointer went down on this button. */
		onItemPointerDown: (event: PointerEvent) => void;
		/** The platform took the gesture away; drop the tap record. */
		onItemPointerCancel: () => void;
		/** A key went down on this button; drop the tap record. */
		onItemKeyDown: () => void;
		/** The button was clicked. */
		onItemClick: (event: MouseEvent) => void;
	}

	const ITEM_SIZE_CLASS: Record<ExpandableActionBarSize, string> = {
		sm: 'h-7 min-w-7 px-1.5',
		md: 'h-8 min-w-8 px-2'
	};

	const ICON_SIZE_CLASS: Record<ExpandableActionBarSize, string> = {
		sm: 'h-3.5 w-3.5',
		md: 'h-4 w-4'
	};
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT, SPRING_SWAP } from '../../ease';
	import { cn } from '../../utils';

	let {
		item,
		size,
		expanded,
		highlighted,
		active,
		reduce,
		itemClass,
		activeItemClass,
		iconClass,
		labelClass,
		badgeClass,
		shortcutClass,
		renderItem,
		onItemPointerEnter,
		onItemPointerDown,
		onItemPointerCancel,
		onItemKeyDown,
		onItemClick
	}: ExpandableActionBarItemProps = $props();

	// Label width springs between 0 and the measured natural width while the
	// margin, offset and blur ride the same folded SPRING_LAYOUT physics.
	const labelW = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const labelML = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const labelX = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const shortcutW = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const shortcutML = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const pressScale = new Spring(1, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});

	let labelEl = $state<HTMLSpanElement | null>(null);
	let shortcutEl = $state<HTMLSpanElement | null>(null);
	let labelNaturalW = 0;
	let shortcutNaturalW = 0;
	let pressed = $state(false);

	$effect(() => {
		// Re-measure when the content itself changes, not only on expand.
		void item.label;
		void item.shortcut;
		const isExpanded = expanded;
		const nat = labelEl?.scrollWidth ?? 0;
		labelNaturalW = nat;
		const natS = shortcutEl?.scrollWidth ?? 0;
		shortcutNaturalW = natS;
		if (reduce) {
			void labelW.set(isExpanded ? nat : 0, { instant: true });
			void labelML.set(isExpanded ? 8 : 0, { instant: true });
			void labelX.set(0, { instant: true });
			void shortcutW.set(isExpanded ? natS : 0, { instant: true });
			void shortcutML.set(isExpanded ? 4 : 0, { instant: true });
			return;
		}
		labelW.target = isExpanded ? nat : 0;
		labelML.target = isExpanded ? 8 : 0;
		labelX.target = isExpanded ? 0 : -4;
		shortcutW.target = item.shortcut ? (isExpanded ? natS : 0) : 0;
		shortcutML.target = item.shortcut ? (isExpanded ? 4 : 0) : 0;
	});

	$effect(() => {
		pressScale.target = pressed && !reduce && !item.disabled ? 0.96 : 1;
	});

	const labelProgress = $derived.by(() => {
		if (labelNaturalW <= 0) return expanded ? 1 : 0;
		return Math.min(1, Math.max(0, labelW.current / labelNaturalW));
	});
	const shortcutProgress = $derived.by(() => {
		if (shortcutNaturalW <= 0) return expanded ? 1 : 0;
		return Math.min(1, Math.max(0, shortcutW.current / shortcutNaturalW));
	});
</script>

{#snippet nodeContent(value: string | Snippet)}
	{#if typeof value === 'string'}
		{value}
	{:else}
		{@render value()}
	{/if}
{/snippet}

<button
	type="button"
	data-action-id={item.id}
	disabled={item.disabled}
	title={typeof item.label === 'string' ? item.label : undefined}
	onpointerenter={(event) => onItemPointerEnter(event)}
	onpointerdown={(event) => {
		pressed = true;
		onItemPointerDown(event);
	}}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => {
		pressed = false;
		onItemPointerCancel();
	}}
	onkeydown={() => onItemKeyDown()}
	onclick={(event) => onItemClick(event)}
	class={cn(
		'relative isolate inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-medium text-muted-foreground outline-none transition-[color,background-color] duration-150 ease-out',
		'focus-visible:text-foreground disabled:pointer-events-none disabled:opacity-40',
		highlighted && 'text-foreground',
		ITEM_SIZE_CLASS[size],
		itemClass,
		active && activeItemClass
	)}
	style="transform: scale({pressScale.current});"
>
	{#if renderItem}
		{@render renderItem(item, { expanded, active })}
	{:else}
		<span
			class={cn(
				'inline-flex shrink-0 items-center justify-center',
				ICON_SIZE_CLASS[size],
				iconClass
			)}
		>
			{@render item.icon()}
		</span>

		<span
			bind:this={labelEl}
			aria-hidden={!expanded}
			style="width: {labelW.current}px; margin-left: {labelML.current}px; transform: translateX({labelX.current}px); opacity: {labelProgress}; filter: blur({(1 - labelProgress) * 3}px);"
			class={cn('inline-block overflow-hidden whitespace-nowrap', labelClass)}
		>
			{@render nodeContent(item.label)}
		</span>

		{#if item.shortcut}
			<span
				bind:this={shortcutEl}
				aria-hidden={!expanded}
				style="width: {shortcutW.current}px; margin-left: {shortcutML.current}px; opacity: {shortcutProgress};"
				class={cn(
					'hidden overflow-hidden whitespace-nowrap text-[11px] text-muted-foreground sm:inline-block',
					shortcutClass
				)}
			>
				{@render nodeContent(item.shortcut)}
			</span>
		{/if}

		{#if item.badge}
			<span
				class={cn(
					'ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[11px] leading-none text-primary-foreground',
					!expanded && 'absolute right-0.5 top-0.5',
					badgeClass
				)}
			>
				{@render nodeContent(item.badge)}
			</span>
		{/if}
	{/if}
</button>
