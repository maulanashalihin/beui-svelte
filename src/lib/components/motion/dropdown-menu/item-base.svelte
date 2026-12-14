<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ItemTone = 'default' | 'destructive';

	export interface DropdownMenuItemProps {
		children?: Snippet;
		/** Called when the item is chosen by click, Enter or Space. */
		onSelect?: () => void;
		/** Dims the item and blocks selecting it. Default: false */
		disabled?: boolean;
		/** Close the whole menu after selecting. Default true. */
		closeOnSelect?: boolean;
		/** "destructive" tints the row for dangerous actions. Default: "default" */
		tone?: ItemTone;
		/** Indent to line up with rows that start with an icon. */
		inset?: boolean;
		/** Text matched by typeahead when the label is not plain text. */
		textValue?: string;
		/** Classes merged onto the item row. */
		class?: string;
	}

	export interface SubTriggerSpec {
		id: string;
		open: boolean;
		controls: string;
		onPointerMove: (event: PointerEvent & { currentTarget: HTMLButtonElement }) => void;
		onPointerLeave: (event: PointerEvent & { currentTarget: HTMLButtonElement }) => void;
		onKeyDown: (event: KeyboardEvent) => void;
		onClick: () => void;
		setEl: (el: HTMLElement | null) => void;
	}

	export interface ItemBaseProps extends DropdownMenuItemProps {
		role?: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
		checked?: boolean;
		subTrigger?: SubTriggerSpec;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { MENU_ITEM_CLASS } from '../menu/menu-item.svelte';
	import { cn } from '../../../utils';
	import { getLevel, getRoot } from './context.svelte';
	import { insidePolygon } from './placement';

	let {
		children,
		onSelect,
		disabled = false,
		closeOnSelect = true,
		tone = 'default',
		inset = false,
		textValue,
		class: className,
		role = 'menuitem',
		checked,
		subTrigger
	}: ItemBaseProps = $props();

	const root = getRoot('DropdownMenuItem');
	const level = getLevel('DropdownMenuItem');

	const ownId = untrack(() => `beui-dropdown-menu-item-${Math.random().toString(36).slice(2, 10)}`);
	const id = $derived(subTrigger?.id ?? ownId);
	const active = $derived(level.activeId === id);

	let el = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		subTrigger?.setEl(el);
		return () => {
			if (subTrigger) subTrigger.setEl(null);
		};
	});

	function onFocus() {
		level.setActiveId(id);
		// Moving to another row of this menu closes a submenu it does not own.
		if (level.openSub && level.openSub !== subTrigger?.id) level.setOpenSub(null);
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		if (event.pointerType === 'touch') return;
		// On the way to an open submenu, crossing this row changes nothing.
		const grace = level.grace.current;
		if (
			grace &&
			Date.now() < grace.until &&
			insidePolygon({ x: event.clientX, y: event.clientY }, grace.polygon)
		) {
			return;
		}
		level.grace.current = null;
		if (subTrigger) {
			subTrigger.onPointerMove(event);
			return;
		}
		if (level.openSub) level.setOpenSub(null);
		if (disabled) {
			if (level.panelEl?.contains(document.activeElement)) {
				level.panelEl.focus({ preventScroll: true });
			}
			return;
		}
		if (document.activeElement !== event.currentTarget) {
			event.currentTarget.focus({ preventScroll: true });
		}
	}

	function onClick(event: MouseEvent) {
		if (disabled) return;
		if (subTrigger) {
			subTrigger.onClick();
			return;
		}
		onSelect?.();
		// `detail` is 0 when Enter or Space picked the row: close without animating.
		if (closeOnSelect) root.setOpen(false, 'first', event.detail === 0);
	}
</script>

<button
	bind:this={el}
	type="button"
	{id}
	{role}
	aria-checked={role === 'menuitem' ? undefined : checked}
	aria-haspopup={subTrigger ? 'menu' : undefined}
	aria-expanded={subTrigger ? subTrigger.open : undefined}
	aria-controls={subTrigger?.open ? subTrigger.controls : undefined}
	aria-disabled={disabled || undefined}
	tabindex={-1}
	data-menu-item=""
	data-level={level.levelId}
	data-disabled={disabled ? '' : undefined}
	data-highlighted={active ? '' : undefined}
	data-text-value={textValue}
	data-tone={tone}
	onfocus={onFocus}
	onpointermove={onPointerMove}
	onpointerleave={subTrigger?.onPointerLeave}
	onkeydown={subTrigger?.onKeyDown}
	onclick={onClick}
	class={cn(
		MENU_ITEM_CLASS,
		'cursor-default gap-2',
		"[&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
		inset && 'pl-9',
		disabled && 'opacity-50',
		tone === 'destructive'
			? 'text-destructive [&_svg]:text-destructive'
			: '[&_svg]:text-muted-foreground',
		className
	)}
>
	{@render children?.()}
</button>
