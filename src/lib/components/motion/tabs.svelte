<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const tabsMessages = {
		scrollLeft: 'Scroll tabs left',
		scrollRight: 'Scroll tabs right'
	};

	export type TabsMessages = typeof tabsMessages;

	export type TabsVariant = 'pill' | 'underline' | 'segment';
	/** Whether trigger icons show on every tab or only on the selected one. */
	export type TabsIconDisplay = 'always' | 'selected';

	export interface TabsContextValue {
		value: string;
		setValue: (v: string) => void;
		variant: TabsVariant;
		icons: TabsIconDisplay;
		placed: boolean;
		setPlaced: (placed: boolean) => void;
		/**
		 * The one tab Tab reaches: the selected tab, or the first enabled one
		 * when nothing enabled is selected. `null` until triggers register.
		 */
		tabStop: string | null;
		registerTab: (value: string, disabled: boolean) => void;
		unregisterTab: (value: string) => void;
		/** Values with a mounted panel, so triggers only point at panels that exist. */
		panels: ReadonlySet<string>;
		registerPanel: (value: string) => void;
		unregisterPanel: (value: string) => void;
		tabId: (value: string) => string;
		panelId: (value: string) => string;
		t: (key: keyof TabsMessages) => string;
	}

	export const TABS_KEY = 'beui-tabs';

	export interface TabsProps {
		/** The tab selected at first when uncontrolled. */
		defaultValue?: string;
		/** The selected tab's value (`bind:value`). */
		value?: string;
		/** Called with the tab's value when a tab is picked. */
		onValueChange?: (v: string) => void;
		/** Selection style: "pill", "underline" or "segment". Default: "pill" */
		variant?: TabsVariant;
		/**
		 * With "selected", a trigger's icon springs open only on the selected tab
		 * and folds away when another is chosen. Defaults to "always".
		 */
		icons?: TabsIconDisplay;
		/** Override any built-in string. */
		labels?: Partial<TabsMessages>;
		/** Play a soft tick when the user picks another tab. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { selectSound } from '../../sounds/select';

	let {
		defaultValue,
		value: valueProp = $bindable(),
		onValueChange,
		variant = 'pill',
		icons = 'always',
		labels,
		sound = false,
		children,
		class: className
	}: TabsProps = $props();

	const t = useMessages('tabs', tabsMessages, () => labels);
	let internal = $state(untrack(() => defaultValue ?? ''));
	const current = $derived(valueProp === undefined ? internal : valueProp);
	const play = useSound(selectSound, { enabled: () => sound });

	function setValue(v: string) {
		if (v !== current) play();
		if (valueProp === undefined) internal = v;
		else valueProp = v;
		onValueChange?.(v);
	}

	let placed = $state(false);
	let tabsMap = $state(new Map<string, boolean>());
	let panelsSet = $state(new Set<string>());
	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));

	function registerTab(tab: string, disabled: boolean) {
		if (tabsMap.get(tab) === disabled) return;
		tabsMap = new Map(tabsMap).set(tab, disabled);
	}
	function unregisterTab(tab: string) {
		if (!tabsMap.has(tab)) return;
		const next = new Map(tabsMap);
		next.delete(tab);
		tabsMap = next;
	}
	function registerPanel(panel: string) {
		if (panelsSet.has(panel)) return;
		panelsSet = new Set(panelsSet).add(panel);
	}
	function unregisterPanel(panel: string) {
		if (!panelsSet.has(panel)) return;
		const next = new Set(panelsSet);
		next.delete(panel);
		panelsSet = next;
	}

	// Resolved during render so the list has exactly one tab stop in the same
	// commit that changes the selection or the tabs.
	const tabStop = $derived.by(() => {
		if (tabsMap.size === 0) return null;
		const enabled = Array.from(tabsMap).filter(([, disabled]) => !disabled);
		return enabled.some(([tab]) => tab === current) ? current : (enabled[0]?.[0] ?? '');
	});

	const ctx = $state<TabsContextValue>(untrack(() => ({
		value: '',
		setValue,
		variant,
		icons,
		get placed() {
			return placed;
		},
		setPlaced: (p) => (placed = p),
		get tabStop() {
			return tabStop;
		},
		registerTab,
		unregisterTab,
		get panels() {
			return panelsSet;
		},
		registerPanel,
		unregisterPanel,
		tabId: (tab) => `${baseId}-tab-${tab.replace(/[^\w-]/g, '_')}`,
		panelId: (tab) => `${baseId}-panel-${tab.replace(/[^\w-]/g, '_')}`,
		t: (key) => t(key)
	})));
	$effect(() => {
		ctx.value = current;
		ctx.variant = variant;
		ctx.icons = icons;
	});
	setContext(TABS_KEY, ctx);
</script>

<div class={className}>
	{@render children?.()}
</div>
