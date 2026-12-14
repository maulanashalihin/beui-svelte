<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface SelectItemProps {
		/** Value reported when this option is picked. */
		value: string;
		/** Prevents picking this option. Default: false */
		disabled?: boolean;
		/** Classes merged onto the option button. */
		class?: string;
		/** Text used for typeahead and the trigger label. Falls back to `value`. */
		labelText?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { MENU_ITEM_CLASS } from './menu/menu-item.svelte';
	import { SELECT_ACTIVE_KEY, SELECT_KEY, type SelectContextValue } from './select.svelte';
	import type { ActiveOptionContext } from './select-content.svelte';

	let {
		value,
		disabled = false,
		class: className,
		labelText,
		children
	}: SelectItemProps = $props();

	const ctx = getContext<SelectContextValue>(SELECT_KEY);
	if (!ctx) throw new Error('SelectItem must be used within <Select>');
	const active = getContext<ActiveOptionContext>(SELECT_ACTIVE_KEY);

	const selected = $derived(ctx.value === value);
	const isActive = $derived(active?.activeId === value);
	const label = $derived(labelText ?? value);

	$effect(() => {
		ctx.register(value, label, disabled);
		return () => ctx.unregister(value);
	});
</script>

<button
	type="button"
	role="option"
	aria-selected={selected}
	{disabled}
	tabindex={isActive ? 0 : -1}
	data-listbox-id={value}
	onpointermove={(event) => {
		if (event.pointerType !== 'touch' && !disabled && !isActive) active?.setActive(value);
	}}
	onclick={(event) => ctx.select(value, event.detail === 0)}
	class={cn(
		MENU_ITEM_CLASS,
		'relative z-10 justify-between gap-2 text-foreground',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
>
	<span class="flex min-w-0 flex-1 items-center gap-2">{@render children?.()}</span>
	{#if selected}
		<Check aria-hidden="true" class="h-3.5 w-3.5 shrink-0" />
	{/if}
</button>
