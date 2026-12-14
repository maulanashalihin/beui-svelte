<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import type { OptionFilter, RegisteredItem } from '../combobox/use-filtered-options.svelte';
	import type { MultiSelectMessages, MultiSelectTranslate } from './messages';

	export type { MultiSelectMessages, MultiSelectTranslate };
	export type RegisteredMultiSelectItem = RegisteredItem;
	export type MultiSelectFilter = OptionFilter;

	export interface MultiSelectContextValue {
		open: boolean;
		setOpen: (open: boolean, restoreFocus?: boolean) => void;
		values: string[];
		toggle: (value: string) => void;
		remove: (value: string) => void;
		query: string;
		setQuery: (query: string) => void;
		activeValue: string | null;
		setActiveValue: (value: string | null) => void;
		moveActive: (direction: 1 | -1 | 'first' | 'last') => void;
		toggleActive: () => void;
		registerItem: (item: RegisteredMultiSelectItem) => void;
		unregisterItem: (value: string) => void;
		labelFor: (value: string) => string;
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
		t: MultiSelectTranslate;
	}

	export const MULTI_SELECT_KEY = 'beui-multi-select';
	export const MULTI_SELECT_GROUP_KEY = 'beui-multi-select-group';

	export function useMultiSelectContext(component: string): MultiSelectContextValue {
		const ctx = getContext<MultiSelectContextValue>(MULTI_SELECT_KEY);
		if (!ctx) throw new Error(`${component} must be used within <MultiSelect>`);
		return ctx;
	}

	export interface MultiSelectProps {
		/** The selected values (`bind:value`). */
		value?: string[];
		/** The initial selected values when uncontrolled. Default: [] */
		defaultValue?: string[];
		/** Called with the new list of values when an option is added or removed. */
		onValueChange?: (value: string[]) => void;
		/** Whether the list is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the list starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the list opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** The search text, for controlled use (`bind:query`). */
		query?: string;
		/** The initial search text when uncontrolled. Default: "" */
		defaultQuery?: string;
		/** Called with the new text when the search input changes. */
		onQueryChange?: (query: string) => void;
		/** Decides which options match the search text. */
		filter?: OptionFilter;
		/** Blocks opening and changing the selection. Default: false */
		disabled?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. `{label}` fills the option label. */
		labels?: Partial<MultiSelectMessages>;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import {
		defaultOptionFilter,
		useFilteredOptions
	} from '../combobox/use-filtered-options.svelte';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { multiSelectMessages } from './messages';

	let {
		value: valueProp = $bindable(),
		defaultValue = [],
		onValueChange,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		query: queryProp = $bindable(),
		defaultQuery = '',
		onQueryChange,
		filter = defaultOptionFilter,
		disabled = false,
		class: className,
		labels,
		children
	}: MultiSelectProps = $props();

	const t = useMessages('multiSelect', multiSelectMessages, () => labels);
	const reduceHook = useReducedMotion();
	const baseId = untrack(() => `beui-multi-select-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	let internalValue = $state<string[]>(untrack(() => defaultValue));
	let internalOpen = $state(untrack(() => defaultOpen));
	let internalQuery = $state(untrack(() => defaultQuery));

	const values = $derived(valueProp === undefined ? internalValue : valueProp);
	const open = $derived(openProp === undefined ? internalOpen : openProp);
	const query = $derived(queryProp === undefined ? internalQuery : queryProp);

	function updateQuery(next: string) {
		if (queryProp === undefined) internalQuery = next;
		else queryProp = next;
		onQueryChange?.(next);
	}

	function updateOpen(next: boolean, restoreFocus = false) {
		if (disabled && next) return;
		if (next !== open) {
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
		value: () => values[0],
		filter: () => filter
	});

	function commitValue(next: string[]) {
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	function toggle(next: string) {
		if (filtered.items.get(next)?.disabled) return;
		commitValue(values.includes(next) ? values.filter((value) => value !== next) : [...values, next]);
		updateQuery('');
		requestAnimationFrame(() => ctx.inputEl?.focus({ preventScroll: true }));
	}

	function remove(itemValue: string) {
		if (!values.includes(itemValue)) return;
		commitValue(values.filter((value) => value !== itemValue));
	}

	function toggleActive() {
		const activeValue = filtered.activeValue;
		if (activeValue) toggle(activeValue);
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

	const ctx = $state<MultiSelectContextValue>(
		untrack(() => ({
			open,
			setOpen: updateOpen,
			values,
			toggle,
			remove,
			query,
			setQuery: updateQuery,
			activeValue: null,
			setActiveValue: filtered.setActiveValue,
			moveActive: filtered.moveActive,
			toggleActive,
			registerItem: filtered.registerItem,
			unregisterItem: filtered.unregisterItem,
			labelFor: (itemValue: string) => filtered.items.get(itemValue)?.label ?? itemValue,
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
		ctx.values = values;
		ctx.query = query;
		ctx.activeValue = filtered.activeValue;
		ctx.activeItemId = filtered.activeItemId;
		ctx.visibleCount = filtered.visibleCount;
		ctx.disabled = disabled;
		ctx.reduce = reduceHook.current;
	});

	setContext(MULTI_SELECT_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('relative w-full', className)}>
	{@render children?.()}
</div>
