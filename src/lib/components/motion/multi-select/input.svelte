<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';

	export interface MultiSelectInputProps
		extends Omit<HTMLInputAttributes, 'class' | 'value' | 'defaultValue'> {
		/** The input element itself, for `bind:element` consumers. */
		element?: HTMLInputElement;
		/** Shows a search icon before the input. Default: false */
		showIcon?: boolean;
		/** Classes merged onto the input element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Search } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { cn } from '../../../utils';
	import { useMultiSelectContext } from './context.svelte';

	let {
		element = $bindable(),
		class: className,
		'aria-label': ariaLabel,
		onkeydown: consumerKeyDown,
		onfocus: consumerFocus,
		onclick: consumerClick,
		oninput: consumerInput,
		onpointerdown: consumerPointerDown,
		placeholder,
		showIcon = false,
		...rest
	}: MultiSelectInputProps = $props();

	const ctx = useMultiSelectContext('MultiSelectInput');

	$effect(() => {
		ctx.inputEl = element ?? null;
	});
	onDestroy(() => {
		if (ctx.inputEl === element) ctx.inputEl = null;
	});

	function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		consumerKeyDown?.(event);
		if (event.defaultPrevented) return;

		if (event.key === 'Backspace' && !ctx.query && ctx.values.length) {
			event.preventDefault();
			ctx.remove(ctx.values.at(-1) ?? '');
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!ctx.open) {
				ctx.setOpen(true);
				return;
			}
			ctx.moveActive(event.key === 'ArrowDown' ? 1 : -1);
		} else if (event.key === 'Home' && ctx.open) {
			event.preventDefault();
			ctx.moveActive('first');
		} else if (event.key === 'End' && ctx.open) {
			event.preventDefault();
			ctx.moveActive('last');
		} else if (event.key === 'Enter') {
			if (event.isComposing || event.keyCode === 229) return;
			event.preventDefault();
			if (ctx.open) ctx.toggleActive();
			else ctx.setOpen(true);
		} else if (event.key === 'Escape' && ctx.open) {
			event.preventDefault();
			ctx.setOpen(false, true);
		}
	}
</script>

<div class="flex min-w-20 flex-1 items-center gap-1.5">
	{#if showIcon}
		<Search aria-hidden="true" class="size-3.5 text-muted-foreground" />
	{/if}
	<input
		{...rest}
		bind:this={element}
		id={ctx.inputId}
		role="combobox"
		aria-label={ariaLabel ?? ctx.t('inputLabel')}
		aria-autocomplete="list"
		aria-expanded={ctx.open}
		aria-controls={ctx.listId}
		aria-activedescendant={ctx.open ? ctx.activeItemId : undefined}
		autocomplete="off"
		disabled={ctx.disabled}
		value={ctx.query}
		placeholder={ctx.values.length ? '' : (placeholder ?? ctx.t('inputPlaceholder'))}
		onpointerdown={(event) => {
			consumerPointerDown?.(event);
			if (event.defaultPrevented || ctx.open) return;
			ctx.setOpen(true);
		}}
		onfocus={(event) => {
			ctx.setOpen(true);
			consumerFocus?.(event);
		}}
		onclick={(event) => {
			ctx.setOpen(true);
			consumerClick?.(event);
		}}
		oninput={(event) => {
			ctx.setOpen(true);
			ctx.setQuery(event.currentTarget.value);
			consumerInput?.(event);
		}}
		onkeydown={handleKeyDown}
		class={cn(
			'h-7 min-w-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
			className
		)}
	/>
</div>
