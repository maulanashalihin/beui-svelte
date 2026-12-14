<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import { parseHex as parseHexForHook, rgbaToHsva as rgbaToHsvaForHook, type Hsva, type Rgba } from '../../../color';
	import type { ColorPickerMessages, ColorPickerTranslate } from './messages';

	export type { ColorPickerMessages, ColorPickerTranslate };

	export interface ColorPickerContextValue {
		id: string;
		t: ColorPickerTranslate;
		hsva: Hsva;
		rgba: Rgba;
		hex: string;
		alpha: boolean;
		disabled: boolean;
		update: (next: Hsva) => void;
		commit: () => void;
		open: boolean;
		setOpen: (open: boolean) => void;
		triggerEl: HTMLElement | null;
		registerTrigger: (el: HTMLElement | null) => void;
		rootEl: HTMLElement | null;
		panelEl: HTMLElement | null;
		registerPanel: (el: HTMLElement | null) => void;
	}

	export const COLOR_PICKER_KEY = 'beui-color-picker';
	/** True inside ColorPickerContent, where the area arrives from the trigger chip. */
	export const COLOR_PICKER_MORPH_KEY = 'beui-color-picker-morph';

	export function useColorPickerContext(component: string): ColorPickerContextValue {
		const ctx = getContext<ColorPickerContextValue>(COLOR_PICKER_KEY);
		if (!ctx) throw new Error(`${component} must be used within <ColorPicker>`);
		return ctx;
	}

	/** Current color and a setter, for custom parts inside a ColorPicker. */
	export function useColorPicker() {
		const ctx = useColorPickerContext('useColorPicker');
		return {
			get hex() {
				return ctx.hex;
			},
			get rgba() {
				return ctx.rgba;
			},
			get hsva() {
				return ctx.hsva;
			},
			get alpha() {
				return ctx.alpha;
			},
			get disabled() {
				return ctx.disabled;
			},
			/** Accepts any hex form. Invalid input is ignored. */
			setColor: (value: string) => {
				const parsed = parseHexForHook(value);
				if (!parsed) return;
				ctx.update(rgbaToHsvaForHook(parsed, ctx.hsva));
				ctx.commit();
			}
		};
	}

	export interface ColorPickerProps {
		/** Controlled hex color (#rgb, #rrggbb or #rrggbbaa) (`bind:value`). */
		value?: string;
		/** The initial hex color when uncontrolled. Default: "#3478f6" */
		defaultValue?: string;
		/** Fires on every change while dragging or typing, with a lowercase hex. */
		onValueChange?: (value: string) => void;
		/** Fires once an interaction settles: pointer release, key, preset or field commit. */
		onValueCommit?: (value: string) => void;
		/** Allow transparency. When false the value is always opaque. Default true. */
		alpha?: boolean;
		/** Submits the hex value with a form under this name. */
		name?: string;
		/** Controlled open state for ColorPickerTrigger + ColorPickerContent (`bind:open`). */
		open?: boolean;
		/** Whether the popover starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the popover opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Disables every control. Default: false */
		disabled?: boolean;
		/** Form id the hidden hex input belongs to. */
		form?: string;
		/** Override any built-in string. */
		labels?: Partial<ColorPickerMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Accessible name for the group. Give it an aria-label, or a legend through children. */
		'aria-label'?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import {
		BLACK,
		clamp,
		formatHex,
		type Hsva as HsvaValue,
		hsvaToRgba,
		parseHex as parseHexValue,
		type Rgba as RgbaValue,
		rgbaToHsva as rgbaToHsvaValue
	} from '../../../color';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import { colorPickerMessages } from './messages';

	let {
		value: valueProp = $bindable(),
		defaultValue = '#3478f6',
		onValueChange,
		onValueCommit,
		alpha = true,
		name,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		disabled = false,
		form,
		labels,
		class: className,
		'aria-label': ariaLabel,
		children
	}: ColorPickerProps = $props();

	const t = useMessages('colorPicker', colorPickerMessages, () => labels);
	const baseId = untrack(() => `beui-color-picker-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLFieldSetElement | null>(null);
	let panelEl = $state<HTMLElement | null>(null);
	let triggerEl = $state<HTMLElement | null>(null);
	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (next === open) return;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const controlled = $derived(valueProp !== undefined);
	const incoming = untrack(() => (valueProp === undefined ? defaultValue : valueProp));
	let colorHold = $state<{ source: string; hsva: HsvaValue }>(
		untrack(() => ({ source: incoming, hsva: rgbaToHsvaValue(parseHexValue(incoming) ?? BLACK) }))
	);

	// A controlled value the picker did not emit itself is re-read here, so the
	// thumbs never paint a stale color for a frame (React adjusts during render).
	const hsvaNow = $derived.by(() => {
		let nextHsva: HsvaValue;
		if (controlled && valueProp !== undefined && valueProp !== colorHold.source) {
			const parsed = parseHexValue(valueProp);
			nextHsva = parsed ? rgbaToHsvaValue(parsed, colorHold.hsva) : colorHold.hsva;
		} else {
			nextHsva = colorHold.hsva;
		}
		if (!alpha && nextHsva.a !== 1) nextHsva = { ...nextHsva, a: 1 };
		return nextHsva;
	});

	// Keep the hold in step with external changes, so hue survives greys across
	// consecutive controlled updates.
	$effect(() => {
		if (controlled && valueProp !== undefined && valueProp !== colorHold.source) {
			colorHold = { source: valueProp, hsva: hsvaNow };
		}
	});

	const rgbaDerived = $derived(hsvaToRgba(hsvaNow));
	const hex = $derived(formatHex(rgbaDerived));
	// Event handlers read the latest emitted hex, which may be ahead of render.
	let hexRef = untrack(() => hex);
	$effect(() => {
		hexRef = hex;
	});

	function update(next: HsvaValue) {
		const clean: HsvaValue = {
			h: clamp(next.h, 0, 360),
			s: clamp(next.s, 0, 100),
			v: clamp(next.v, 0, 100),
			a: alpha ? clamp(next.a, 0, 1) : 1
		};
		const nextHex = formatHex(hsvaToRgba(clean));
		const changed = nextHex !== hexRef;
		hexRef = nextHex;
		colorHold = { source: nextHex, hsva: clean };
		if (valueProp !== undefined) valueProp = nextHex;
		if (changed) onValueChange?.(nextHex);
	}

	function commit() {
		onValueCommit?.(hexRef);
	}

	const ctx = $state<ColorPickerContextValue>(
		untrack(() => ({
			id: baseId,
			t,
			hsva: hsvaNow,
			rgba: rgbaDerived,
			hex,
			alpha,
			disabled,
			update,
			commit,
			open,
			setOpen,
			triggerEl: null,
			registerTrigger: (el) => {
				triggerEl = el;
			},
			rootEl: null,
			panelEl: null,
			registerPanel: (el) => {
				panelEl = el;
			}
		}))
	);

	$effect(() => {
		ctx.hsva = hsvaNow;
		ctx.rgba = rgbaDerived;
		ctx.hex = hex;
		ctx.alpha = alpha;
		ctx.disabled = disabled;
		ctx.open = open;
		ctx.triggerEl = triggerEl;
		ctx.rootEl = rootEl;
		ctx.panelEl = panelEl;
	});

	setContext(COLOR_PICKER_KEY, ctx);
</script>

<fieldset
	bind:this={rootEl}
	disabled={disabled}
	{form}
	aria-label={ariaLabel}
	class={cn(
		'relative flex w-full min-w-0 max-w-72 flex-col gap-3 border-0 p-0',
		// Holding a trigger, the root is just the trigger's box, so the panel
		// anchors under it even inside a stretching flex or grid parent.
		'has-[>[data-color-picker-trigger]]:w-fit has-[>[data-color-picker-trigger]]:self-start',
		disabled && 'opacity-50',
		className
	)}
>
	{@render children?.()}
	{#if name}
		<input type="hidden" {name} value={hex} {form} />
	{/if}
</fieldset>
