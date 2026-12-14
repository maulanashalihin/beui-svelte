<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AdaptiveStepperValueProps
		extends Omit<HTMLAttributes<HTMLOutputElement>, 'class' | 'children'> {
		/** Classes merged onto the root element. */
		class?: string;
		/** Render prop receiving the numeric value, or static children. */
		children?: Snippet<[number]> | Snippet;
		/** Plain number/string value to display instead of children. */
		valueText?: string | number;
	}

	function roll(_node: HTMLElement, params: { distance: number; reduce: boolean }) {
		return {
			duration: params.reduce ? 180 : 180,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}; filter: blur(${(1 - t) * 2}px);`
					: `opacity: ${0.35 + 0.65 * t}; transform: translateY(${(1 - t) * params.distance}%); filter: blur(${(1 - t) * 2}px);`
		};
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import LiquidItem from './liquid-item.svelte';
	import {
		ADAPTIVE_STEPPER_KEY,
		STEPPER_LIQUID_TRANSITION,
		type AdaptiveStepperContextValue
	} from './adaptive-stepper.svelte';

	let {
		children,
		valueText,
		class: className,
		style,
		...rest
	}: AdaptiveStepperValueProps = $props();

	const context = getContext<AdaptiveStepperContextValue>(ADAPTIVE_STEPPER_KEY);
	if (!context) throw new Error('AdaptiveStepperValue must be used within <AdaptiveStepper>');

	const geometry = $derived(
		context.atMin && context.atMax
			? { x: 0, width: 216 }
			: context.atMin
				? { x: 0, width: 152 }
				: context.atMax
					? { x: 64, width: 152 }
					: { x: 64, width: 88 }
	);
	const renderedValue = $derived(valueText ?? context.value);
	const canRoll = $derived(
		typeof renderedValue === 'number' || typeof renderedValue === 'string'
	);
	const distance = $derived(context.reduce || !canRoll ? 0 : context.direction * 32);
</script>

<LiquidItem
	x={geometry.x}
	y={0}
	width={geometry.width}
	height={48}
	radius={24}
	transition={STEPPER_LIQUID_TRANSITION}
>
	<output
		{...rest}
		aria-live="polite"
		aria-atomic="true"
		class={cn(
			'flex size-full min-w-0 items-center justify-center overflow-hidden rounded-full border border-transparent bg-transparent bg-clip-padding px-4 text-lg font-medium tabular-nums text-foreground',
			className
		)}
		{style}
	>
		<span class="sr-only">{context.valueText}</span>
		<span
			aria-hidden="true"
			class="relative grid min-h-[1.1em] min-w-[1ch] place-items-center overflow-hidden leading-none"
		>
			{#key context.value}
				<span
					class="col-start-1 row-start-1 will-change-[transform,filter,opacity]"
					in:roll={{ distance, reduce: context.reduce }}
					out:roll={{ distance: -distance, reduce: context.reduce }}
				>
					{#if children}
						{@render children(context.value)}
					{:else}
						{renderedValue}
					{/if}
				</span>
			{/key}
		</span>
	</output>
</LiquidItem>

