<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface RadioContext {
		value: string;
		setValue: (value: string) => void;
		/**
		 * The one option Tab reaches: the selected option, or the first enabled
		 * one when nothing enabled is selected. `null` until options register.
		 */
		tabStop: string | null;
		register: (value: string, disabled: boolean) => void;
		unregister: (value: string) => void;
	}

	export const RADIO_KEY = 'beui-radio-group';

	export interface RadioGroupProps {
		/** The selected value, for controlled use (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. Default: "" */
		defaultValue?: string;
		/** Called with the item's value when the selection changes. */
		onValueChange?: (value: string) => void;
		/** Stacks items in a column or wraps them in a row. Default: "vertical" */
		orientation?: 'vertical' | 'horizontal';
		/** Accessible name for the group when no visible label names it. */
		'aria-label'?: string;
		/** Id of a visible element that names the group. */
		'aria-labelledby'?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { cn } from '../../utils';

	let {
		value: valueProp = $bindable(),
		defaultValue = '',
		onValueChange,
		orientation = 'vertical',
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		class: className,
		children
	}: RadioGroupProps = $props();

	let internal = $state(untrack(() => defaultValue));
	const current = $derived(valueProp === undefined ? internal : valueProp);
	let options = $state(new Map<string, boolean>());

	function setValue(next: string) {
		if (valueProp === undefined) internal = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	function register(option: string, disabled: boolean) {
		if (options.get(option) === disabled) return;
		options = new Map(options).set(option, disabled);
	}

	function unregister(option: string) {
		if (!options.has(option)) return;
		const next = new Map(options);
		next.delete(option);
		options = next;
	}

	// Resolved during render so the group has exactly one tab stop in the same
	// commit that changes the selection or the options.
	const tabStop = $derived.by(() => {
		if (options.size === 0) return null;
		const enabled = Array.from(options).filter(([, disabled]) => !disabled);
		return enabled.some(([option]) => option === current)
			? current
			: (enabled[0]?.[0] ?? '');
	});

	const ctx = $state<RadioContext>({
		get value() {
			return current;
		},
		setValue,
		get tabStop() {
			return tabStop;
		},
		register,
		unregister
	});

	setContext(RADIO_KEY, ctx);
</script>

<div
	role="radiogroup"
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledBy}
	class={cn(
		'flex gap-3',
		orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap',
		className
	)}
>
	{@render children?.()}
</div>
