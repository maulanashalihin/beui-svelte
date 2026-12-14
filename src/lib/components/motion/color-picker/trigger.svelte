<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ColorPickerTriggerProps {
		/** Replaces the hex label beside the chip. */
		children?: Snippet;
		/** Classes merged onto the button. */
		class?: string;
		/** Accessible name for the trigger. */
		'aria-label'?: string;
	}

	const CHECKERBOARD =
		'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 8px 8px';
	const CHIP_RADIUS = 12;
</script>

<script lang="ts">
	import { useColorPickerContext } from './root.svelte';
	import { cn } from '../../../utils';
	import TriggerLabel from './trigger-label.svelte';

	let {
		children,
		class: className,
		'aria-label': ariaLabel
	}: ColorPickerTriggerProps = $props();

	const ctx = useColorPickerContext('ColorPickerTrigger');

	let buttonEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		ctx.registerTrigger(buttonEl);
		return () => ctx.registerTrigger(null);
	});
</script>

<button
	bind:this={buttonEl}
	type="button"
	data-color-picker-trigger=""
	disabled={ctx.disabled}
	aria-label={ariaLabel}
	aria-haspopup="dialog"
	aria-expanded={ctx.open}
	aria-controls={ctx.open ? `${ctx.id}-content` : undefined}
	onclick={(event) => {
		if (!event.defaultPrevented) ctx.setOpen(!ctx.open);
	}}
	class={cn(
		'inline-flex h-10 w-fit items-center gap-2.5 rounded-full border border-border bg-background pr-4 pl-2 text-sm text-foreground outline-none transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
		className
	)}
>
	<span aria-hidden="true" class="relative size-6 shrink-0">
		<!-- The chip's empty socket while it is out being the area. -->
		<span class="absolute inset-0 rounded-full border border-dashed border-foreground/20"></span>
		{#if !ctx.open}
			<span
				class="absolute inset-0 overflow-hidden"
				style="border-radius: {CHIP_RADIUS}px; background: {CHECKERBOARD};"
			>
				<span
					class="absolute inset-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
					style="background-color: {ctx.hex}; border-radius: {CHIP_RADIUS}px;"
				></span>
			</span>
		{/if}
	</span>
	{#if children}
		{@render children()}
	{:else}
		<TriggerLabel hex={ctx.hex} />
	{/if}
</button>
