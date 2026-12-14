<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';

	export interface ComboboxInputProps
		extends Omit<HTMLInputAttributes, 'class' | 'value' | 'defaultValue'> {
		/** The input element itself, for `bind:element` consumers. */
		element?: HTMLInputElement;
		/** Classes merged onto the wrapper around the search icon and input. */
		wrapperClassName?: string;
		/** Classes merged onto the input element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Search } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { useTouchCapable } from '../../../hooks/use-touch-capable.svelte';
	import { cn } from '../../../utils';
	import { useComboboxContext } from './context.svelte';

	let {
		element = $bindable(),
		class: className,
		wrapperClassName,
		'aria-label': ariaLabel,
		onkeydown: consumerKeyDown,
		onfocus: consumerFocus,
		onclick: consumerClick,
		oninput: consumerInput,
		onpointerdown: consumerPointerDown,
		placeholder,
		...rest
	}: ComboboxInputProps = $props();

	const ctx = useComboboxContext('ComboboxInput');
	const canTouch = useTouchCapable();

	$effect(() => {
		ctx.inputEl = element ?? null;
	});
	onDestroy(() => {
		if (ctx.inputEl === element) ctx.inputEl = null;
	});

	const selectedLabel = $derived(ctx.labelFor(ctx.value));

	function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		consumerKeyDown?.(event);
		if (event.defaultPrevented) return;

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			// Opening is the whole action. While closed the list is still filtering
			// by the query the last session left, so a step taken here would be
			// measured against rows the next render replaces - and stamped with a
			// query it no longer has, which discards it. Open onto the selection,
			// and let the next key step through the list the user can see.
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
			if (ctx.open) ctx.selectActive();
			else ctx.setOpen(true);
		} else if (event.key === 'Escape' && ctx.open) {
			event.preventDefault();
			ctx.setOpen(false, true);
		}
	}
</script>

<div class={cn('flex min-w-0 flex-1 items-center gap-2', wrapperClassName)}>
	<Search aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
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
		value={ctx.open ? ctx.query : (selectedLabel ?? '')}
		placeholder={placeholder ?? ctx.t('inputPlaceholder')}
		onpointerdown={(event) => {
			consumerPointerDown?.(event);
			if (event.defaultPrevented || ctx.open) return;
			event.preventDefault();
			ctx.inputEl?.focus({ preventScroll: true });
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
			'h-10 min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
			// Keep one font-size utility so caller classes can override it.
			'text-[length:var(--combobox-input-size,--theme(--text-sm,inherit))]/[--theme(--text-sm--line-height,inherit)]',
			// iOS zooms on focus below 16px, even before hydration. The hook
			// also detects touch on devices that report a fine pointer.
			'any-pointer-coarse:[--combobox-input-size:max(16px,--theme(--text-base,1rem))]',
			canTouch.current && '[--combobox-input-size:max(16px,--theme(--text-base,1rem))]',
			className
		)}
	/>
</div>
