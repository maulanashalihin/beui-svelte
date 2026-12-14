<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import type { ComboboxMessages, ComboboxTranslate } from './messages';
	import type { OptionFilter, RegisteredItem } from './use-filtered-options.svelte';

	export type { ComboboxMessages, ComboboxTranslate, RegisteredItem };

	export type ComboboxFilter = OptionFilter;

	export interface ComboboxContextValue {
		open: boolean;
		setOpen: (open: boolean, restoreFocus?: boolean) => void;
		value: string | undefined;
		select: (value: string) => void;
		query: string;
		setQuery: (query: string) => void;
		/** The option the list is currently pointing at, resolved during render. */
		activeValue: string | null;
		/**
		 * Records where the pointer or keyboard moved to. The recorded value is
		 * dropped when the query or the result set changes, so it does not always
		 * survive to the next `activeValue`.
		 */
		setActiveValue: (value: string | null) => void;
		moveActive: (direction: 1 | -1 | 'first' | 'last') => void;
		selectActive: () => void;
		registerItem: (item: RegisteredItem) => void;
		unregisterItem: (value: string) => void;
		labelFor: (value: string | undefined) => string | undefined;
		isVisible: (value: string) => boolean;
		hasVisibleItems: (groupId: string) => boolean;
		visibleCount: number;
		activeItemId: string | undefined;
		triggerId: string;
		listId: string;
		inputId: string;
		disabled: boolean;
		reduce: boolean;
		/** The trigger field element; parts register themselves here. */
		triggerEl: HTMLElement | null;
		/** The portalled panel element, registered by the content part. */
		contentEl: HTMLElement | null;
		/** The search input element, registered by the input part. */
		inputEl: HTMLInputElement | null;
		activeLayoutId: string;
		t: ComboboxTranslate;
	}

	export const COMBOBOX_KEY = 'beui-combobox';
	export const COMBOBOX_GROUP_KEY = 'beui-combobox-group';

	export function useComboboxContext(component: string): ComboboxContextValue {
		const ctx = getContext<ComboboxContextValue>(COMBOBOX_KEY);
		if (!ctx) throw new Error(`${component} must be used within <Combobox>`);
		return ctx;
	}

	export interface ComboboxProps {
		/** The selected value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. */
		defaultValue?: string;
		/** Called with the option value when the user picks an option. */
		onValueChange?: (value: string) => void;
		/** Whether the list is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the list starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the next open state when the list opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** The search text, for controlled use (`bind:query`). */
		query?: string;
		/** The initial search text when uncontrolled. Default: "" */
		defaultQuery?: string;
		/** Called with the new text when the query changes. It clears on close. */
		onQueryChange?: (query: string) => void;
		/** Return true to show an option for the query. Default: fuzzy match on value and keywords */
		filter?: ComboboxFilter;
		/** Disables the input and blocks opening the list. Default: false */
		disabled?: boolean;
		/** Play open and close swishes and a select on a pick. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<ComboboxMessages>;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../../hooks/use-sound.svelte';
	import { closeSound } from '../../../sounds/close';
	import { openSound } from '../../../sounds/open';
	import { selectSound } from '../../../sounds/select';
	import { cn } from '../../../utils';
	import { comboboxMessages } from './messages';
	import {
		defaultOptionFilter,
		useFilteredOptions
	} from './use-filtered-options.svelte';

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		query: queryProp = $bindable(),
		defaultQuery = '',
		onQueryChange,
		filter = defaultOptionFilter,
		disabled = false,
		sound = false,
		class: className,
		labels,
		children
	}: ComboboxProps = $props();

	const t = useMessages('combobox', comboboxMessages, () => labels);
	const reduceHook = useReducedMotion();
	const baseId = untrack(() => `beui-combobox-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	let internalValue = $state<string | undefined>(untrack(() => defaultValue));
	let internalOpen = $state(untrack(() => defaultOpen));
	let internalQuery = $state(untrack(() => defaultQuery));

	const currentValue = $derived(valueProp === undefined ? internalValue : valueProp);
	const open = $derived(openProp === undefined ? internalOpen : openProp);
	const query = $derived(queryProp === undefined ? internalQuery : queryProp);

	function updateQuery(next: string) {
		if (queryProp === undefined) internalQuery = next;
		else queryProp = next;
		onQueryChange?.(next);
	}

	const playOpen = useSound(openSound, { enabled: () => sound });
	const playClose = useSound(closeSound, { enabled: () => sound });
	const playSelect = useSound(selectSound, { enabled: () => sound });

	// `quiet` skips the close sweep when a pick already made its own sound.
	function updateOpen(next: boolean, restoreFocus = false, quiet = false) {
		if (disabled && next) return;
		if (next !== open) {
			if (!quiet) {
				if (next) playOpen();
				else playClose();
			}
			if (openProp === undefined) internalOpen = next;
			else openProp = next;
			onOpenChange?.(next);
		}
		if (!next) updateQuery('');
		if (restoreFocus) {
			requestAnimationFrame(() => ctx.inputEl?.focus({ preventScroll: true }));
		}
	}

	const filtered = useFilteredOptions({
		open: () => open,
		query: () => query,
		value: () => currentValue,
		filter: () => filter
	});

	function select(next: string) {
		if (filtered.items.get(next)?.disabled) return;
		playSelect();
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
		updateOpen(false, true, true);
	}

	function selectActive() {
		const activeValue = filtered.activeValue;
		if (activeValue) select(activeValue);
	}

	$effect(() => {
		if (!open) return;
		const frame = requestAnimationFrame(() => ctx.inputEl?.focus({ preventScroll: true }));
		return () => cancelAnimationFrame(frame);
	});

	// The panel is portalled out of the root, so a press inside it counts as
	// inside here even though the root element cannot contain it.
	useDismiss({
		open: () => open,
		onDismiss: (reason) => updateOpen(false, reason === 'escape'),
		isInside: (target) =>
			Boolean(rootEl?.contains(target)) || Boolean(ctx.contentEl?.contains(target)),
		layerEl: () => ctx.contentEl ?? rootEl,
		focusOutside: true
	});

	const ctx = $state<ComboboxContextValue>(
		untrack(() => ({
			open,
			setOpen: updateOpen,
			value: currentValue,
			select,
			query,
			setQuery: updateQuery,
			activeValue: null,
			setActiveValue: filtered.setActiveValue,
			moveActive: filtered.moveActive,
			selectActive,
			registerItem: filtered.registerItem,
			unregisterItem: filtered.unregisterItem,
			labelFor: (itemValue: string | undefined) =>
				itemValue === undefined ? undefined : filtered.items.get(itemValue)?.label,
			isVisible: (itemValue: string) =>
				!filtered.listQuery.trim() || filtered.visibleValues.has(itemValue),
			hasVisibleItems: (groupId: string) => filtered.visibleGroupIds.has(groupId),
			visibleCount: 0,
			activeItemId: undefined,
			triggerId: `${baseId}-trigger`,
			listId: `${baseId}-list`,
			inputId: `${baseId}-input`,
			disabled,
			reduce: false,
			triggerEl: null,
			contentEl: null,
			inputEl: null,
			activeLayoutId: `${baseId}-active`,
			t
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.value = currentValue;
		ctx.query = query;
		ctx.activeValue = filtered.activeValue;
		ctx.activeItemId = filtered.activeItemId;
		ctx.visibleCount = filtered.visibleCount;
		ctx.disabled = disabled;
		ctx.reduce = reduceHook.current;
	});

	setContext(COMBOBOX_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('relative w-full', className)}>
	{@render children?.()}
</div>
