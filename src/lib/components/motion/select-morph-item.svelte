<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MorphSelectItemProps {
		/** Value reported when this option is picked. */
		value: string;
		/** Make the option unselectable and skip it in keyboard navigation. Default: false */
		disabled?: boolean;
		/** Classes merged onto the option button. */
		class?: string;
		/** Text used for typeahead and the trigger label. Falls back to `value` (Svelte snippets are opaque, so string children cannot be read). */
		labelText?: string;
		children?: Snippet;
	}

	const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext, untrack } from 'svelte';
	import { cn } from '../../utils';
	import { MENU_ITEM_CLASS } from './menu/menu-item.svelte';
	import {
		MORPH_SELECT_ACTIVE_KEY,
		MORPH_SELECT_KEY,
		type MorphSelectActiveContext,
		type MorphSelectContextValue
	} from './select-morph.svelte';

	let {
		value,
		disabled = false,
		class: className,
		labelText,
		children
	}: MorphSelectItemProps = $props();

	const ctx = getContext<MorphSelectContextValue>(MORPH_SELECT_KEY);
	if (!ctx) throw new Error('MorphSelectItem must be used within <MorphSelect>');
	const active = getContext<MorphSelectActiveContext>(MORPH_SELECT_ACTIVE_KEY);

	const selected = $derived(ctx.value === value);
	const isActive = $derived(active?.activeId === value);
	const label = $derived(labelText ?? value);

	$effect(() => {
		const registeredValue = value;
		const registeredLabel = label;
		const registeredDisabled = disabled;
		// Untracked: registering reads the registry state, and this effect must
		// not subscribe to it (it would re-register on every registry change).
		untrack(() => ctx.register(registeredValue, registeredLabel, registeredDisabled));
		return () => untrack(() => ctx.unregister(registeredValue));
	});

	// Staggered entrance (React's LIST/ITEM variants): each row's slice of the
	// morph progress drives its fade, rise and de-blur. A keyboard open skips
	// the stagger entirely, as the panel mounts fresh in React.
	const index = $derived(ctx.rows.findIndex((row) => row.id === value));
	const reveal = $derived.by(() => {
		if (ctx.reduce || ctx.instant) return ctx.open ? 1 : 0;
		const start = 0.2 + Math.max(0, index) * 0.045;
		return clamp01((ctx.progress.current - start) / 0.3);
	});
</script>

<li
	role="none"
	class="relative z-10"
	style="opacity: {reveal}; transform: translateY({(1 - reveal) * -6}px); filter: blur({(1 -
		reveal) *
		3}px);"
>
	<button
		type="button"
		role="option"
		aria-selected={selected}
		{disabled}
		tabindex={isActive ? 0 : -1}
		data-listbox-id={value}
		onpointermove={(event) => {
			if (event.pointerType !== 'touch' && !disabled && !isActive) active?.setActive(value);
		}}
		onclick={(event) => ctx.select(value, event.detail === 0)}
		class={cn(
			MENU_ITEM_CLASS,
			'justify-between gap-2 text-foreground',
			'disabled:pointer-events-none disabled:opacity-50',
			className
		)}
	>
		<span class="flex min-w-0 flex-1 items-center gap-2">{@render children?.()}</span>
		{#if selected}
			<Check aria-hidden="true" class="h-3.5 w-3.5 shrink-0" />
		{/if}
	</button>
</li>
