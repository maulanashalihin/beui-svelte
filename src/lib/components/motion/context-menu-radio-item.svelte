<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ContextMenuItemProps } from './context-menu-item.svelte';

	export interface ContextMenuRadioItemProps
		extends Omit<ContextMenuItemProps, 'onSelect' | 'children'> {
		/** The value this item sets on its radio group. */
		value: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import ContextMenuItem from './context-menu-item.svelte';
	import { CONTEXT_MENU_RADIO_KEY, type ContextMenuRadioGroupContextValue } from './context-menu-radio-group.svelte';

	let { value, children, ...rest }: ContextMenuRadioItemProps = $props();

	const group = getContext<ContextMenuRadioGroupContextValue>(CONTEXT_MENU_RADIO_KEY);
	if (!group) {
		throw new Error('ContextMenuRadioItem must be used within <ContextMenuRadioGroup>');
	}

	const checked = $derived(group.value === value);
</script>

<ContextMenuItem
	{...rest}
	role="menuitemradio"
	ariaChecked={checked}
	onSelect={() => group.onValueChange?.(value)}
>
	{@render children?.()}
	<!-- The mark sits at the end of the row, never before the label. -->
	<span aria-hidden="true" class="ml-auto flex h-4 w-4 shrink-0 items-center justify-center">
		<Check
			aria-hidden="true"
			class={cn('h-3.5 w-3.5 transition-opacity', checked ? 'opacity-100' : 'opacity-0')}
			strokeWidth={2.4}
		/>
	</span>
</ContextMenuItem>
