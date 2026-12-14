<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ComboboxItemProps {
		/** Unique value set on the combobox when this item is picked. */
		value: string;
		children?: Snippet;
		/** Text used for search and the selected label. Default: `value` (Svelte snippets are opaque, so string children cannot be read). */
		textValue?: string;
		/** Extra search terms that match this item. */
		keywords?: string[];
		/** Dims the item and stops it from being picked. Default: false */
		disabled?: boolean;
		/** Called with the item's value when it is picked. */
		onSelect?: (value: string) => void;
		/** Classes merged onto the item button. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { COMBOBOX_GROUP_KEY, useComboboxContext } from './context.svelte';

	let {
		value,
		children,
		textValue,
		keywords = [],
		disabled = false,
		onSelect,
		class: className
	}: ComboboxItemProps = $props();

	const ctx = useComboboxContext('ComboboxItem');
	const groupId = getContext<string | null>(COMBOBOX_GROUP_KEY) ?? null;
	const id = untrack(() => `beui-combobox-item-${Math.random().toString(36).slice(2, 10)}`);

	let itemEl = $state<HTMLButtonElement | null>(null);
	const getEl = () => itemEl;

	const label = $derived(textValue ?? value);
	const visible = $derived(ctx.isVisible(value));
	const active = $derived(ctx.activeValue === value);
	const selected = $derived(ctx.value === value);
	const keywordKey = $derived(keywords.join('\u0000'));
	const normalizedKeywords = $derived(keywordKey ? keywordKey.split('\u0000') : []);

	$effect(() => {
		const registeredValue = value;
		const registeredLabel = label;
		const registeredKeywords = [...normalizedKeywords];
		const registeredDisabled = disabled;
		// Untracked: registering reads the registry state, and this effect must
		// not subscribe to it (it would re-register on every registry change).
		untrack(() =>
			ctx.registerItem({
				value: registeredValue,
				label: registeredLabel,
				keywords: registeredKeywords,
				disabled: registeredDisabled,
				groupId,
				id,
				el: getEl
			})
		);
		return () => untrack(() => ctx.unregisterItem(registeredValue));
	});

	// The check mark pops in on a pick and winds back out on a new one.
	const check = new Tween(untrack(() => (ctx.value === value ? 1 : 0)), {
		duration: 0,
		easing: easeOut
	});
	$effect(() => {
		void check.set(selected ? 1 : 0, { duration: ctx.reduce ? 0 : 140, easing: easeOut });
	});
</script>

{#if visible}
	<button
		bind:this={itemEl}
		{id}
		type="button"
		role="option"
		aria-selected={selected}
		{disabled}
		tabindex={-1}
		data-combobox-item=""
		data-listbox-id={value}
		data-active={active || undefined}
		data-selected={selected || undefined}
		onpointermove={() => {
			if (!disabled) ctx.setActiveValue(value);
		}}
		onpointerdown={(event) => event.preventDefault()}
		onclick={() => {
			if (disabled) return;
			onSelect?.(value);
			ctx.select(value);
		}}
		class={cn(
			'relative flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm outline-none transition-colors duration-150',
			active ? 'text-foreground' : 'text-muted-foreground',
			'disabled:pointer-events-none disabled:opacity-45',
			className
		)}
	>
		<span class="min-w-0 flex-1">{@render children?.()}</span>
		<span
			aria-hidden="true"
			class="grid size-5 shrink-0 place-items-center text-foreground"
			style="opacity: {check.current}; transform: scale({0.82 + 0.18 * check.current});"
		>
			<Check class="size-4" />
		</span>
	</button>
{/if}
