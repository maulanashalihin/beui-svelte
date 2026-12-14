<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ContextMenuItemTone = 'default' | 'destructive';

	export interface ContextMenuItemProps {
		children?: Snippet;
		/** Called when the item is clicked or chosen with the keyboard. */
		onSelect?: () => void;
		/** Dims the item and skips it in keyboard navigation. Default: false */
		disabled?: boolean;
		/** Closes the menu after the item is chosen. Default: true */
		closeOnSelect?: boolean;
		/** Colors the item red for destructive actions. Default: "default" */
		tone?: ContextMenuItemTone;
		/** Adds left padding so the text lines up with items that have an icon. Default: false */
		inset?: boolean;
		/** Classes merged onto the item button. */
		class?: string;
		/** Text matched by typeahead, when the item's own text is not plain. */
		textValue?: string;
		/** Menu role of the row. Default: "menuitem" (checkbox/radio items override). */
		role?: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
		/** Checked state announced by checkbox/radio roles. */
		ariaChecked?: boolean;
	}
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { cn } from '../../utils';
	import { CONTEXT_MENU_KEY, type ContextMenuContextValue } from './context-menu.svelte';
	import { MENU_ITEM_CLASS } from './menu/menu-item.svelte';

	let {
		children,
		onSelect,
		disabled = false,
		closeOnSelect = true,
		tone = 'default',
		inset = false,
		class: className,
		textValue,
		role = 'menuitem',
		ariaChecked
	}: ContextMenuItemProps = $props();

	const ctx = getContext<ContextMenuContextValue>(CONTEXT_MENU_KEY);
	if (!ctx) throw new Error('ContextMenuItem must be used within <ContextMenu>');

	const id = untrack(() => `beui-context-menu-item-${Math.random().toString(36).slice(2, 10)}`);
</script>

<button
	type="button"
	{id}
	{role}
	aria-checked={role === 'menuitem' ? undefined : ariaChecked}
	{disabled}
	data-menu-item=""
	data-level={ctx.menuId}
	data-disabled={disabled ? '' : undefined}
	data-text-value={textValue}
	data-tone={tone}
	tabindex={-1}
	onfocus={() => ctx.setActiveId(id)}
	onpointermove={(event) => {
		if (!disabled && event.pointerType !== 'touch') event.currentTarget.focus();
	}}
	onclick={() => {
		if (disabled) return;
		onSelect?.();
		if (closeOnSelect) ctx.setOpen(false);
	}}
	class={cn(
		MENU_ITEM_CLASS,
		'gap-2.5',
		'focus-visible:ring-2 focus-visible:ring-foreground/15',
		'disabled:pointer-events-none disabled:opacity-40',
		inset && 'pl-9',
		tone === 'destructive' ? 'text-destructive' : 'text-foreground',
		className
	)}
>
	{@render children?.()}
</button>
