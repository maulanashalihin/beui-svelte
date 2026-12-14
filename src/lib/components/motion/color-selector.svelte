<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';

	export interface ColorSelectorContextValue {
		value: string;
		select: (value: string) => void;
		name: string;
		disabled: boolean;
		required: boolean;
		form?: string;
	}

	export const COLOR_SELECTOR_KEY = 'beui-color-selector';

	export interface ColorSelectorProps extends Omit<HTMLAttributes<HTMLFieldSetElement>, 'class'> {
		/** The selected color value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. Default: "" */
		defaultValue?: string;
		/** Called with the item value when the selection changes. */
		onValueChange?: (value: string) => void;
		/** The radio group name used in form submission. Generated when omitted. */
		name?: string;
		/** Disables the whole group. Default: false */
		disabled?: boolean;
		/** Form id the radios belong to. */
		form?: string;
		/** Requires a choice before the form submits. Default: false */
		required?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { cn } from '../../utils';

	let {
		value: valueProp = $bindable(),
		defaultValue = '',
		onValueChange,
		name,
		disabled = false,
		required = false,
		form,
		class: className,
		children,
		...rest
	}: ColorSelectorProps = $props();

	const id = untrack(() => Math.random().toString(36).slice(2, 10));
	let internal = $state(untrack(() => defaultValue));
	const current = $derived(valueProp === undefined ? internal : valueProp);

	const ctx = $state<ColorSelectorContextValue>(untrack(() => ({
		value: '',
		select: (next) => {
			if (next === current) return;
			if (valueProp === undefined) internal = next;
			else valueProp = next;
			onValueChange?.(next);
		},
		name: name ?? id,
		disabled,
		required,
		form
	})));
	$effect(() => {
		ctx.value = current;
		ctx.disabled = disabled;
		ctx.required = required;
		ctx.name = name ?? id;
		ctx.form = form;
	});
	setContext(COLOR_SELECTOR_KEY, ctx);
</script>

<fieldset
	{...rest}
	{disabled}
	{form}
	class={cn('min-w-0 border-0 p-0', className)}
>
	{@render children?.()}
</fieldset>
