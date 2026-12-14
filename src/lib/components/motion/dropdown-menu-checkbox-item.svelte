<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { DropdownMenuItemProps } from './dropdown-menu/item-base.svelte';
	import type { ItemTone } from './dropdown-menu/item-base.svelte';

	export type { ItemTone };

	export interface DropdownMenuCheckboxItemProps
		extends Omit<DropdownMenuItemProps, 'onSelect' | 'tone' | 'inset'> {
		/** Whether the row is checked (`bind:checked` works too). */
		checked?: boolean;
		/** Called with the new checked state when the row is toggled. */
		onCheckedChange?: (checked: boolean) => void;
		/** Whether to close the menu after toggling. Default: false */
		closeOnSelect?: boolean;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { getRoot } from './dropdown-menu/context.svelte';
	import ItemBase from './dropdown-menu/item-base.svelte';

	let {
		checked = $bindable(false),
		onCheckedChange,
		closeOnSelect = false,
		children,
		disabled,
		textValue,
		class: className
	}: DropdownMenuCheckboxItemProps = $props();

	const root = getRoot('DropdownMenuCheckboxItem');

	// The mark pops in on the panel spring; reduced motion fades it instead.
	const mark = new Tween(checked ? 1 : 0, { duration: 160, easing: easeOut });
	$effect(() => {
		if (root.reduce) {
			void mark.set(checked ? 1 : 0, { duration: 100, easing: easeOut });
		} else {
			void mark.set(checked ? 1 : 0, { duration: 180, easing: easeOut });
		}
	});

	function onSelect() {
		if (!closeOnSelect) root.playSelect();
		const next = !checked;
		checked = next;
		onCheckedChange?.(next);
	}
</script>

<ItemBase
	{disabled}
	{textValue}
	class={className}
	role="menuitemcheckbox"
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
