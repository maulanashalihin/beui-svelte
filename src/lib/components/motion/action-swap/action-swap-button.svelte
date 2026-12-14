<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type {
		ActionSwapAnimation,
		ActionSwapButtonSize,
		ActionSwapButtonVariant,
		ActionSwapItem
	} from './types';

	export type {
		ActionSwapAnimation,
		ActionSwapButtonSize,
		ActionSwapButtonVariant,
		ActionSwapItem
	} from './types';

	export interface ActionSwapButtonProps extends Omit<HTMLButtonAttributes, 'class' | 'value'> {
		/** States the button steps through, each with a label and optional icon. */
		items: ActionSwapItem[];
		/** The id of the shown item, for controlled use (`bind:value`). */
		value?: string;
		/** The initial item id when uncontrolled. Default: the first item. */
		defaultValue?: string;
		/** Called with the next item's id and the item when a press advances it. */
		onValueChange?: (value: string, item: ActionSwapItem) => void;
		/** Visual style of the button. Default: "secondary" */
		variant?: ActionSwapButtonVariant;
		/** Button height and padding. Default: "md" */
		size?: ActionSwapButtonSize;
		/** How the label and icon swap between items. Default: "blur" */
		animation?: ActionSwapAnimation;
		/** Show only the icon and use the label as the accessible name. Default: true for size "icon" */
		iconOnly?: boolean;
		/** Advance to the next item on each press, wrapping at the end. Default: true */
		cycle?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}

	const VARIANT_CLASS: Record<ActionSwapButtonVariant, string> = {
		primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
		secondary: 'border border-border bg-card text-foreground hover:border-border',
		outline: 'border border-border bg-transparent text-foreground hover:bg-muted/60',
		ghost: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
	};

	const SIZE_CLASS: Record<ActionSwapButtonSize, string> = {
		sm: 'h-8 gap-1.5 rounded-full px-3 text-xs',
		md: 'h-10 gap-2 rounded-full px-4 text-sm',
		lg: 'h-12 gap-2.5 rounded-full px-5 text-base',
		icon: 'h-10 w-10 rounded-full'
	};
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { tick } from 'svelte';
	import { SPRING_PRESS } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import ActionSwapIcon from './action-swap-icon.svelte';
	import ActionSwapText from './action-swap-text.svelte';

	let {
		items,
		defaultValue,
		value = $bindable(untrack(() => defaultValue ?? items[0]?.id)),
		onValueChange,
		variant = 'secondary',
		size = 'md',
		animation = 'blur',
		iconOnly = size === 'icon',
		cycle = true,
		class: className,
		element = $bindable(),
		disabled = false,
		onclick,
		...rest
	}: ActionSwapButtonProps = $props();

	const reduce = useReducedMotion();

	const currentValue = $derived(value ?? items[0]?.id);
	const activeIndex = $derived(Math.max(0, items.findIndex((item) => item.id === currentValue)));
	const activeItem = $derived(items[activeIndex] ?? items[0]);
	const hasIcon = $derived(items.some((item) => item.icon));
	const nextItem = $derived(
		cycle && items.length > 0 ? items[(activeIndex + 1) % items.length] : undefined
	);
	const accessibleLabel = $derived(
		activeItem?.ariaLabel ??
			(iconOnly && typeof activeItem?.label === 'string' ? activeItem.label : undefined)
	);
	const labelText = $derived(typeof activeItem?.label === 'string' ? activeItem.label : undefined);

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !disabled ? 0.97 : 1;
	});

	// Width glide: a label of a different length resizes the button, so the
	// width tweens from the old measure to the new one on the layout spring's
	// feel (a Tween with easeOut approximates its critically damped glide).
	const widthTween = new Tween(0, { duration: 320, easing: easeOut });
	let widthOverride = $state<number | null>(null);
	let widthTimer: ReturnType<typeof setTimeout> | null = null;

	async function glideWidth(from: number) {
		await tick();
		const to = element?.offsetWidth ?? from;
		if (!element || reduce.current || to === from) return;
		widthOverride = from;
		widthTween.set(from, { duration: 0 });
		widthTween.target = to;
		if (widthTimer) clearTimeout(widthTimer);
		widthTimer = setTimeout(() => (widthOverride = null), 340);
	}

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented || disabled || !cycle || !nextItem) return;
		const from = element?.offsetWidth ?? 0;
		value = nextItem.id;
		onValueChange?.(nextItem.id, nextItem);
		void glideWidth(from);
	}
</script>

{#if activeItem}
	<button
		bind:this={element}
		type="button"
		{disabled}
		style="border-radius: 9999px; transform: scale({scale.current}); {widthOverride !== null
			? `width: ${widthTween.current}px;`
			: ''}"
		class={cn(
			'inline-flex items-center justify-center overflow-hidden font-medium transition-colors',
			'disabled:pointer-events-none disabled:opacity-50',
			VARIANT_CLASS[variant],
			SIZE_CLASS[size],
			className
		)}
		aria-label={accessibleLabel}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		onpointercancel={() => (pressed = false)}
		onclick={handleClick}
		{...rest}
	>
		{#if hasIcon}
			<span class="inline-flex shrink-0">
				<ActionSwapIcon
					value={activeItem.id}
					animation={animation}
					icon={activeItem.icon}
					class="h-4 w-4"
				/>
			</span>
		{/if}
		{#if !iconOnly}
			<span class="inline-flex max-w-full min-w-0">
				<ActionSwapText value={activeItem.id} animation={animation} text={labelText}>
					{#if typeof activeItem.label !== 'string'}
						{@render activeItem.label()}
					{/if}
				</ActionSwapText>
			</span>
		{/if}
	</button>
{/if}
