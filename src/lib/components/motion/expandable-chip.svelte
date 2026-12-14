<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ExpandableChipProps {
		/** Whether the hidden part is revealed (`bind:expanded`). */
		expanded?: boolean;
		/** The initial expanded state when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the control expands or collapses. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Chip text; pressing it toggles the action. */
		label: string | Snippet;
		/** Icon for the action button revealed when expanded. */
		actionIcon: Snippet;
		/** Accessible name for the action button. */
		actionLabel: string;
		/** Called when the revealed action button is pressed. */
		onAction?: () => void;
		/** Collapse and return focus to the chip after the action runs. Default: true */
		collapseOnAction?: boolean;
		/** Disable both the chip and its action. */
		disabled?: boolean;
		/** Classes merged onto the chip's outer surface. */
		class?: string;
		/** Classes merged onto the label button. */
		labelClass?: string;
		/** Classes merged onto the action button. */
		actionClass?: string;
	}

	const CONTINUITY_SPRING = { stiffness: 220, damping: 17, mass: 0.85 } as const;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		label,
		actionIcon,
		actionLabel,
		onAction,
		collapseOnAction = true,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		disabled = false,
		class: className,
		labelClass,
		actionClass
	}: ExpandableChipProps = $props();

	const reduce = useReducedMotion();
	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(expandedProp === undefined ? internalExpanded : expandedProp);
	let triggerEl = $state<HTMLButtonElement | null>(null);

	function setExpanded(next: boolean) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	function handleAction() {
		onAction?.();
		if (collapseOnAction) {
			setExpanded(false);
			triggerEl?.focus();
		}
	}

	const slotW = new Spring(0, {
		stiffness: CONTINUITY_SPRING.stiffness / CONTINUITY_SPRING.mass,
		damping: CONTINUITY_SPRING.damping / CONTINUITY_SPRING.mass
	});
	$effect(() => {
		slotW.target = isExpanded ? 32 : 0;
		if (reduce.current) void slotW.set(isExpanded ? 32 : 0, { instant: true });
	});

	const scale = new Spring(1, {
		stiffness: CONTINUITY_SPRING.stiffness / CONTINUITY_SPRING.mass,
		damping: CONTINUITY_SPRING.damping / CONTINUITY_SPRING.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current && !disabled ? 0.97 : 1;
	});
</script>

<span class="inline-flex">
	<div
		class={cn(
			'inline-flex h-10 items-center overflow-hidden rounded-full border border-border bg-transparent text-sm text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring',
			className
		)}
		style="border-radius: 9999px;"
	>
		<button
			bind:this={triggerEl}
			type="button"
			aria-expanded={isExpanded}
			{disabled}
			class={cn(
				'h-full py-0 pl-3 font-medium whitespace-nowrap outline-none disabled:pointer-events-none disabled:opacity-50',
				isExpanded ? 'pr-1' : 'pr-3',
				labelClass
			)}
			onclick={() => setExpanded(!isExpanded)}
		>
			{#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
		</button>
		<span
			class="relative inline-flex h-10 shrink-0 items-center overflow-hidden"
			aria-hidden={!isExpanded}
			style="width: {slotW.current}px; opacity: {isExpanded ? 1 : 0}; filter: blur({isExpanded ? 0 : 4}px); transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1), filter 150ms cubic-bezier(0.16, 1, 0.3, 1);"
		>
			<button
				type="button"
				aria-label={actionLabel}
				disabled={disabled || !isExpanded}
				class={cn(
					'flex h-10 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground disabled:pointer-events-none',
					disabled && 'opacity-50',
					actionClass
				)}
				onclick={handleAction}
				onpointerdown={() => (pressed = true)}
				onpointerup={() => (pressed = false)}
				onpointerleave={() => (pressed = false)}
				style="transform: scale({scale.current});"
			>
				<span aria-hidden="true">{@render actionIcon()}</span>
			</button>
		</span>
	</div>
</span>
