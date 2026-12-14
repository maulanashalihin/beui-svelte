<script lang="ts" module>
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import type { ButtonSize, ButtonVariant } from './button-base.svelte';

	export interface ButtonLinkProps extends Omit<HTMLAnchorAttributes, 'class'> {
		/** Visual style: filled, card, ghost or outline. Default: "primary" */
		variant?: ButtonVariant;
		/** Height and padding; "icon" is a square icon-only link. Default: "md" */
		size?: ButtonSize;
		/** Scale while pressed. Default 0.97. */
		pressScale?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** The anchor element itself, for `bind:this` consumers. */
		element?: HTMLAnchorElement;
	}

	const VARIANT_CLASS: Record<ButtonVariant, string> = {
		primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
		secondary: 'border border-border bg-card text-foreground hover:border-border',
		ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
		outline: 'border border-border bg-transparent text-foreground hover:bg-muted/60'
	};

	const SIZE_CLASS: Record<ButtonSize, string> = {
		sm: 'h-8 px-3 text-xs gap-1.5 rounded-full',
		md: 'h-10 px-5 text-sm gap-2 rounded-full',
		lg: 'h-12 px-6 text-base gap-2 rounded-full',
		icon: 'h-8 w-8 rounded-full'
	};
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import type { Snippet } from 'svelte';

	let {
		variant = 'primary',
		size = 'md',
		pressScale = 0.97,
		class: className,
		element = $bindable(),
		children,
		...rest
	}: ButtonLinkProps & { children?: Snippet } = $props();

	const reduce = useReducedMotion();
	// svelte/motion's Spring has no `mass`: dividing stiffness and damping by
	// it keeps the same equation of motion (m·x″ + c·x′ + k·x = 0, ÷ m).
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});

	let pressed = $state(false);

	$effect(() => {
		scale.target = pressed && !reduce.current ? pressScale : 1;
	});
</script>

<a
	bind:this={element}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	class={cn(
		'inline-flex cursor-pointer items-center justify-center font-medium select-none',
		'transition-colors',
		VARIANT_CLASS[variant],
		SIZE_CLASS[size],
		className
	)}
	style="transform: scale({scale.current})"
	{...rest}
>
	{@render children?.()}
</a>
