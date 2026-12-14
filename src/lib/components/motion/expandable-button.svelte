<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ExpandableButtonProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Whether the hidden part is revealed (`bind:expanded`). */
		expanded?: boolean;
		/** The initial expanded state when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the control expands or collapses. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Icon always shown in the collapsed button. */
		icon: Snippet;
		/** Text revealed beside the icon when expanded. */
		label: string | Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Matches the Motion Patterns "Layout continuity" recipe so the surface
	// keeps its identity while its footprint changes.
	const CONTINUITY_SPRING = { stiffness: 220, damping: 17, mass: 0.85 } as const;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		icon,
		label,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		class: className,
		onclick,
		disabled = false,
		type = 'button',
		'aria-label': ariaLabel,
		...rest
	}: ExpandableButtonProps = $props();

	const reduce = useReducedMotion();
	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(expandedProp === undefined ? internalExpanded : expandedProp);

	function setExpanded(next: boolean) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	// Width springs between the icon-only box and the measured expanded box.
	let labelEl = $state<HTMLSpanElement | null>(null);
	const width = new Spring(44, {
		stiffness: CONTINUITY_SPRING.stiffness / CONTINUITY_SPRING.mass,
		damping: CONTINUITY_SPRING.damping / CONTINUITY_SPRING.mass
	});
	$effect(() => {
		const target = isExpanded ? Math.max(44, (labelEl?.scrollWidth ?? 0) + 48) : 44;
		width.target = target;
		if (reduce.current) void width.set(target, { instant: true });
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
	<button
		{...rest}
		{type}
		aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
		aria-expanded={isExpanded}
		{disabled}
		onclick={(e) => {
			onclick?.(e);
			if (!e.defaultPrevented) setExpanded(!isExpanded);
		}}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		class={cn(
			'relative inline-flex h-11 min-w-11 items-center overflow-hidden rounded-full border border-border bg-transparent p-1 pr-1 text-sm font-medium text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
			className
		)}
		style="border-radius: 9999px; width: {width.current}px; transform: scale({scale.current});"
	>
		<span class="grid size-9 shrink-0 place-items-center" aria-hidden="true">
			{@render icon()}
		</span>
		{#if isExpanded}
			<span
				class="relative inline-flex items-center whitespace-nowrap pr-3"
				aria-hidden="true"
				style="opacity: {reduce.current ? 1 : 1}; filter: blur(0px); transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), filter 200ms cubic-bezier(0.16, 1, 0.3, 1);"
			>
				{#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
			</span>
		{/if}
		<!-- Sizer copy keeps the measured width honest while collapsed. -->
		<span bind:this={labelEl} class="invisible absolute inline-flex items-center whitespace-nowrap pr-3" aria-hidden="true">
			{#if typeof label === 'string'}{label}{:else}{@render label()}{/if}
		</span>
	</button>
</span>
