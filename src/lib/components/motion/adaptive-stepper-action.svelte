<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AdaptiveStepperActionProps
		extends Omit<HTMLButtonAttributes, 'class' | 'onclick'> {
		/** Step direction: -1 decrement, 1 increment. */
		direction: -1 | 1;
		/** Called on click before the step. Call `preventDefault()` to skip the step. */
		onclick?: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Minus, Plus } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { cn } from '../../utils';
	import LiquidItem from './liquid-item.svelte';
	import {
		ADAPTIVE_STEPPER_KEY,
		STEPPER_LIQUID_TRANSITION,
		type AdaptiveStepperContextValue
	} from './adaptive-stepper.svelte';

	let {
		direction,
		children,
		class: className,
		onclick,
		element = $bindable(),
		style,
		tabindex,
		'aria-label': ariaLabel,
		...rest
	}: AdaptiveStepperActionProps = $props();

	const context = getContext<AdaptiveStepperContextValue>(ADAPTIVE_STEPPER_KEY);
	if (!context) throw new Error('AdaptiveStepper action must be used within <AdaptiveStepper>');

	const hidden = $derived(direction === -1 ? context.atMin : context.atMax);
	const label = $derived(
		ariaLabel ?? context.t(direction === -1 ? 'decrease' : 'increase')
	);
	const action = $derived(direction === -1 ? context.decrement : context.increment);
	const x = $derived(direction === -1 ? (hidden ? 32 : 0) : hidden ? 136 : 168);

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !context.reduce && !context.disabled && !hidden ? 0.94 : 1;
	});

	$effect(() => {
		if (direction === -1) context.decrementEl = element ?? null;
		else context.incrementEl = element ?? null;
	});
</script>

<LiquidItem x={x} y={0} width={48} height={48} radius={24} transition={STEPPER_LIQUID_TRANSITION}>
	<button
		bind:this={element}
		{...rest}
		type="button"
		aria-label={label}
		aria-hidden={hidden || undefined}
		tabindex={hidden ? -1 : tabindex}
		disabled={context.disabled || hidden}
		onclick={(event) => {
			onclick?.(event);
			if (!event.defaultPrevented) action(event.detail === 0);
		}}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		class={cn(
			'grid size-full place-items-center rounded-full border border-transparent bg-transparent bg-clip-padding text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
			hidden && 'hover:bg-transparent',
			context.disabled && 'opacity-50',
			className
		)}
		style="transform: scale({scale.current}); {style ?? ''}"
	>
		<span
			aria-hidden="true"
			style="opacity: {hidden ? 0 : 1}; filter: blur({hidden ? 2 : 0}px); transition: opacity {context.reduce
				? 0
				: 150}ms cubic-bezier(0.16, 1, 0.3, 1), filter {context.reduce
				? 0
				: 150}ms cubic-bezier(0.16, 1, 0.3, 1);"
		>
			{#if children}
				{@render children()}
			{:else if direction === -1}
				<Minus class="size-5" strokeWidth={2.5} />
			{:else}
				<Plus class="size-5" strokeWidth={2.5} />
			{/if}
		</span>
	</button>
</LiquidItem>
