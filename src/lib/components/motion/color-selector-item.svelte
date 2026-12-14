<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';

	export interface ColorSelectorItemProps
		extends Omit<
			HTMLInputAttributes,
			'type' | 'value' | 'defaultValue' | 'checked' | 'defaultChecked' | 'name' | 'children' | 'size' | 'class'
		> {
		/** Value reported and submitted when this color is picked. */
		value: string;
		/** Any CSS color, including a custom property. */
		color: string;
		/** Accessible color name; selection never relies on color alone. */
		label: string;
		/** Applied to the visible swatch surface. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { COLOR_SELECTOR_KEY, type ColorSelectorContextValue } from './color-selector.svelte';

	let {
		value,
		color,
		label,
		disabled = false,
		class: className,
		style,
		onchange,
		...rest
	}: ColorSelectorItemProps = $props();

	const context = getContext<ColorSelectorContextValue>(COLOR_SELECTOR_KEY);
	if (!context) throw new Error('ColorSelectorItem must be used within ColorSelector');

	const reduce = useReducedMotion();
	const selected = $derived(context.value === value);
	const unavailable = $derived(disabled || context.disabled);

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !unavailable ? 0.94 : 1;
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<label
	tabindex={-1}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	class={cn(
		'relative inline-flex shrink-0 rounded-full',
		unavailable ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
	)}
	style="transform: scale({scale.current});"
>
	<input
		{...rest}
		type="radio"
		name={context.name}
		{value}
		checked={selected}
		disabled={unavailable}
		required={context.required}
		form={context.form}
		aria-label={label}
		onchange={(event) => {
			onchange?.(event);
			if (!event.defaultPrevented) context.select(value);
		}}
		class="peer sr-only"
	/>
	<span
		aria-hidden="true"
		data-color-value={value}
		style={style}
		class={cn(
			'relative flex size-11 items-center justify-center rounded-full border border-foreground/10 bg-muted/60',
			'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground',
			className
		)}
	>
		<span
			class="size-5 rounded-full border border-black/5"
			style="background-color: {color};"
		></span>
	</span>
</label>
