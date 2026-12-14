<script lang="ts" module>
	import type { DropdownMenuItemProps } from './dropdown-menu/item-base.svelte';

	export interface DropdownMenuRadioItemProps
		extends Omit<DropdownMenuItemProps, 'onSelect' | 'tone' | 'inset'> {
		/** The row's value. Checked when it matches the group's `value`. */
		value: string;
		/** Whether to close the menu after picking. Default: false */
		closeOnSelect?: boolean;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { getRoot } from './dropdown-menu/context.svelte';
	import ItemBase from './dropdown-menu/item-base.svelte';
	import { RADIO_GROUP_KEY, type RadioGroupContextValue } from './dropdown-menu-radio-group.svelte';

	let {
		value,
		closeOnSelect = false,
		children,
		disabled,
		textValue,
		class: className
	}: DropdownMenuRadioItemProps = $props();

	const root = getRoot('DropdownMenuRadioItem');
	const group = getContext<RadioGroupContextValue>(RADIO_GROUP_KEY);
	if (!group) throw new Error('DropdownMenuRadioItem must be used within <DropdownMenuRadioGroup>');

	const checked = $derived(group.value === value);

	// The mark glides between rows on the panel spring; reduced motion fades it.
	const mark = new Tween(0, { duration: 180, easing: easeOut });
	$effect(() => {
		if (root.reduce) {
			void mark.set(checked ? 1 : 0, { duration: 100, easing: easeOut });
		} else {
			void mark.set(checked ? 1 : 0, { duration: 180, easing: easeOut });
		}
	});

	function onSelect() {
		// A pick that closes the menu sounds through the close sweep instead.
		if (!closeOnSelect && !checked) root.playSelect();
		group.assign(value);
	}
</script>

<ItemBase
	{disabled}
	{textValue}
	class={className}
	role="menuitemradio"
	{checked}
	{closeOnSelect}
	{onSelect}
>
	{@render children?.()}
	<!-- The mark sits at the end of the row, never before the label. -->
	<span aria-hidden="true" class="ml-auto flex size-4 shrink-0 items-center justify-center">
		<span
			class="flex"
			style="opacity: {mark.current}; transform: scale({root.reduce ? 1 : 0.6 + 0.4 * mark.current});"
		>
			<Check class="size-3.5 text-foreground" strokeWidth={2.4} />
		</span>
	</span>
</ItemBase>
