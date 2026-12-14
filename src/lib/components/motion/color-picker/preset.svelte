<script lang="ts" module>
	export interface ColorPickerPresetProps {
		/** Hex color this preset applies. */
		value: string;
		/** Accessible color name. Defaults to the hex. */
		label?: string;
		/** Classes merged onto the button. */
		class?: string;
	}

	const CHECKERBOARD =
		'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 8px 8px';
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { formatHex, parseHex, rgbaToHsva } from '../../../color';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';

	let { value, label, class: className }: ColorPickerPresetProps = $props();

	const ctx = useColorPickerContext('ColorPickerPreset');
	const reduceHook = useReducedMotion();

	const parsed = $derived(parseHex(value));
	const normalized = $derived(parsed ? formatHex(parsed) : value);
	const selected = $derived(normalized === ctx.hex);

	let pressed = $state(false);
	const tapScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		tapScale.target = pressed && !reduceHook.current && !ctx.disabled ? 0.88 : 1;
	});
</script>

<button
	type="button"
	disabled={ctx.disabled}
	aria-label={label ?? normalized}
	aria-pressed={selected}
	onpointerdown={() => {
		pressed = true;
	}}
	onpointerup={() => {
		pressed = false;
	}}
	onpointerleave={() => {
		pressed = false;
	}}
	onclick={(event) => {
		if (event.defaultPrevented || !parsed) return;
		ctx.update(rgbaToHsva(parsed, ctx.hsva));
		ctx.commit();
	}}
	class={cn(
		'relative size-6 shrink-0 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-foreground disabled:cursor-not-allowed',
		className
	)}
	style="transform: scale({tapScale.current});"
>
	{#if selected}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute -inset-[3px] rounded-full border-2 border-foreground/70"
		></span>
	{/if}
	<span
		aria-hidden="true"
		class="absolute inset-0 overflow-hidden rounded-full"
		style="background: {CHECKERBOARD};"
	>
		<span
			class="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
			style="background-color: {normalized};"
		></span>
	</span>
</button>
