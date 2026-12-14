<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface RadioGroupContextValue {
		value: string;
		onValueChange?: (value: string) => void;
		/** Set the group value and report it (`bind:value` or `onValueChange`). */
		assign: (value: string) => void;
	}

	export const RADIO_GROUP_KEY = 'beui-dropdown-menu-radio-group';

	export interface DropdownMenuRadioGroupProps {
		/** The `value` of the checked radio row (`bind:value` works too). */
		value?: string;
		/** Called with the picked row's value when a radio row is selected. */
		onValueChange?: (value: string) => void;
		/** Classes merged onto the group wrapper. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';

	let {
		value: valueProp = $bindable(),
		onValueChange,
		class: className,
		children
	}: DropdownMenuRadioGroupProps = $props();

	let internal = $state('');
	const current = $derived(valueProp ?? internal);

	function assign(next: string) {
		if (valueProp === undefined) internal = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	const ctx = $state<RadioGroupContextValue>(
		untrack(() => ({
			value: current,
			onValueChange,
			assign
		}))
	);

	$effect(() => {
		ctx.value = current;
		ctx.onValueChange = onValueChange;
	});

	setContext(RADIO_GROUP_KEY, ctx);
</script>

<div class={className}>
	{@render children?.()}
</div>
