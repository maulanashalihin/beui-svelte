<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type {
		OverflowActionItem,
		OverflowActionsSize
	} from './overflow-actions.svelte';

	export interface OverflowActionsActionProps {
		/** The action this button runs. */
		item: OverflowActionItem;
		/** Button and spacing size. */
		size: OverflowActionsSize;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Whether the pointer can hover. */
		canHover: boolean;
		/** Whether this is an overflow (extra) action. */
		overflow?: boolean;
		/** Whether an overflow action is currently shown. */
		visible?: boolean;
		/** Classes for the button. */
		class?: string;
		/** Classes for the icon wrapper. */
		iconClass?: string;
		/** Classes for the label. */
		labelClass?: string;
		/** Called with the item after its own `onClick` runs. */
		onAction: (item: OverflowActionItem) => void;
	}

	const ACTION_SIZE_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'h-8 min-w-8 gap-1.5 px-3',
		md: 'h-9 min-w-9 gap-2 px-3.5'
	};

	const ICON_SIZE_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'h-3.5 w-3.5',
		md: 'h-4 w-4'
	};

	// The soft layout spring the overflow group shares (folded mass).
	const SHELL_SPRING = { stiffness: 220, damping: 17, mass: 0.85 };
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { cn } from '../../utils';

	let {
		item,
		size,
		reduce,
		canHover,
		overflow = false,
		visible = true,
		class: className,
		iconClass,
		labelClass,
		onAction
	}: OverflowActionsActionProps = $props();

	// Overflow enter/exit: opacity and blur on a short ease-out tween (React's
	// variants inherit the shell spring; the tween keeps the same read).
	const fade = new Tween(untrack(() => (overflow ? 0 : 1)), {
		duration: 180,
		easing: easeOut
	});
	const scale = new Spring(1, {
		stiffness: SHELL_SPRING.stiffness / SHELL_SPRING.mass,
		damping: SHELL_SPRING.damping / SHELL_SPRING.mass
	});
	let pressed = $state(false);
	let hovered = $state(false);

	$effect(() => {
		if (!overflow) return;
		const shown = visible;
		if (reduce) void fade.set(shown ? 1 : 0, { duration: 0 });
		else void fade.set(shown ? 1 : 0, { duration: 180, easing: easeOut });
	});

	$effect(() => {
		if (reduce || item.disabled) {
			scale.target = 1;
			return;
		}
		scale.target = pressed ? 0.97 : hovered && canHover ? 1.008 : 1;
	});
</script>

{#snippet nodeContent(value: string | Snippet)}
	{#if typeof value === 'string'}
		{value}
	{:else}
		{@render value()}
	{/if}
{/snippet}

<span
	class="inline-flex shrink-0"
	style="transform: scale({scale.current}); opacity: {overflow ? fade.current : 1}; filter: blur({overflow && !reduce ? (1 - fade.current) * 4 : 0}px);"
>
	<button
		type="button"
		disabled={item.disabled}
		aria-label={item.ariaLabel}
		tabindex={overflow && !visible ? -1 : undefined}
		title={typeof item.label === 'string' ? item.label : undefined}
		onpointerenter={() => (hovered = true)}
		onpointerleave={() => (hovered = false)}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointercancel={() => (pressed = false)}
		onclick={() => {
			item.onClick?.();
			onAction(item);
		}}
		class={cn(
			'inline-flex shrink-0 items-center justify-center rounded-full bg-background font-medium text-foreground outline-none',
			'disabled:pointer-events-none disabled:opacity-45',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			ACTION_SIZE_CLASS[size],
			className
		)}
	>
		{#if item.icon}
			<span
				class={cn(
					'inline-flex shrink-0 items-center justify-center',
					ICON_SIZE_CLASS[size],
					iconClass
				)}
			>
				{@render nodeContent(item.icon)}
			</span>
		{/if}
		<span class={cn('whitespace-nowrap', labelClass)}>
			{@render nodeContent(item.label)}
		</span>
	</button>
</span>
