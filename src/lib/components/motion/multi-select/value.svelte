<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TransitionConfig } from 'svelte/transition';
	import { easeOut } from '../../../easing';

	export interface MultiSelectValueProps {
		/** Shown while nothing is selected and the list is closed. Default: "Select options" */
		placeholder?: string;
		/** Render snippet receiving each selected value and its label. */
		children?: Snippet<[string, string]>;
		/** Classes merged onto the wrapper around the chips. */
		class?: string;
		/** Classes merged onto each selected value chip. */
		chipClassName?: string;
	}

	// Chips land rising out of a small scale and leave by wiping right-to-left
	// under a fixed clip (React's enter/exit variants). The wipe keeps layout
	// until the outro ends, where React's popLayout drops the chip at once.
	function chipIn(
		_node: Element,
		params: { reduce: boolean }
	): TransitionConfig {
		return {
			duration: params.reduce ? 150 : 180,
			easing: easeOut,
			css: (t) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 6}px) scale(${0.92 + 0.08 * t});`
		};
	}

	function chipOut(
		_node: Element,
		params: { reduce: boolean }
	): TransitionConfig {
		return {
			duration: params.reduce ? 0 : 160,
			easing: easeOut,
			css: (t) =>
				params.reduce
					? `opacity: ${t};`
					: `clip-path: inset(0 0 0 ${(1 - t) * 100}% round 0.5rem);`
		};
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { useMultiSelectContext } from './context.svelte';

	let {
		placeholder,
		children,
		class: className,
		chipClassName
	}: MultiSelectValueProps = $props();

	const ctx = useMultiSelectContext('MultiSelectValue');
	const reduceHook = useReducedMotion();
	const showPlaceholder = $derived(ctx.values.length === 0 && !ctx.open);
</script>

<div class={cn('contents', className)}>
	{#if showPlaceholder}
		<span class="text-muted-foreground">
			{placeholder ?? ctx.t('valuePlaceholder')}
		</span>
	{/if}
	{#each ctx.values as value (value)}
		{@const label = ctx.labelFor(value)}
		<span
			in:chipIn={{ reduce: reduceHook.current }}
			out:chipOut={{ reduce: reduceHook.current }}
			class={cn(
				'inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-medium text-foreground',
				chipClassName
			)}
		>
			<span class="truncate">
				{#if children}
					{@render children(value, label)}
				{:else}
					{label}
				{/if}
			</span>
			<button
				type="button"
				data-multi-select-remove=""
				aria-label={ctx.t('removeValue', { label })}
				disabled={ctx.disabled}
				onpointerdown={(event) => event.stopPropagation()}
				onclick={(event) => {
					event.stopPropagation();
					ctx.remove(value);
					ctx.inputEl?.focus({ preventScroll: true });
				}}
				class="-mr-1 grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			>
				<X aria-hidden="true" class="size-3" />
			</button>
		</span>
	{/each}
</div>
