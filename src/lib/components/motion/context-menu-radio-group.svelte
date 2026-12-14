<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ContextMenuRadioGroupContextValue {
		value: string;
		onValueChange?: (value: string) => void;
	}

	export const CONTEXT_MENU_RADIO_KEY = 'beui-context-menu-radio';

	export interface ContextMenuRadioGroupProps {
		/** The value of the checked radio item. */
		value: string;
		/** Called with the item's value when a radio item is chosen. */
		onValueChange?: (value: string) => void;
		children?: Snippet;
		/** Classes merged onto the group element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';

	let { value, onValueChange, children, class: className }: ContextMenuRadioGroupProps = $props();

	const ctx = $state<ContextMenuRadioGroupContextValue>(
		untrack(() => ({ value, onValueChange }))
	);

	$effect(() => {
		ctx.value = value;
		ctx.onValueChange = onValueChange;
	});

	setContext(CONTEXT_MENU_RADIO_KEY, ctx);
</script>

<div class={className}>
	{@render children?.()}
</div>
