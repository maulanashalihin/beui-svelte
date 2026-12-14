<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ColorPickerEyeDropperProps {
		/** Button content. Defaults to the pipette icon. */
		children?: Snippet;
		/** Classes merged onto the button. */
		class?: string;
		/** Accessible name for the button. Default: "Pick a color from the screen" */
		'aria-label'?: string;
	}

	type EyeDropperConstructor = new () => { open: () => Promise<{ sRGBHex: string }> };
</script>

<script lang="ts">
	import { Pipette } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { parseHex, rgbaToHsva } from '../../../color';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';

	let {
		children,
		class: className,
		'aria-label': ariaLabel
	}: ColorPickerEyeDropperProps = $props();

	const ctx = useColorPickerContext('ColorPickerEyeDropper');
	const reduceHook = useReducedMotion();

	let EyeDropperCtor = $state<EyeDropperConstructor | null>(null);
	$effect(() => {
		const ctor = (window as Window & { EyeDropper?: EyeDropperConstructor }).EyeDropper;
		if (ctor) EyeDropperCtor = ctor;
	});

	let pressed = $state(false);
	const tapScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		tapScale.target = pressed && !reduceHook.current && !ctx.disabled ? 0.92 : 1;
	});
</script>

{#if EyeDropperCtor}
	<button
		type="button"
		disabled={ctx.disabled}
		aria-label={ariaLabel ?? ctx.t('eyeDropper')}
		onpointerdown={() => {
			pressed = true;
		}}
		onpointerup={() => {
			pressed = false;
		}}
		onpointerleave={() => {
			pressed = false;
		}}
		onclick={async (event) => {
			if (event.defaultPrevented) return;
			const ctor = EyeDropperCtor;
			if (!ctor) return;
			try {
				const { sRGBHex } = await new ctor().open();
				const parsed = parseHex(sRGBHex);
				if (!parsed) return;
				ctx.update(rgbaToHsva({ ...parsed, a: ctx.hsva.a }, ctx.hsva));
				ctx.commit();
			} catch {
				// Dismissed with Escape.
			}
		}}
		class={cn(
			'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
			className
		)}
		style="transform: scale({tapScale.current});"
	>
		{#if children}
			{@render children()}
		{:else}
			<Pipette aria-hidden="true" class="size-4" />
		{/if}
	</button>
{/if}
