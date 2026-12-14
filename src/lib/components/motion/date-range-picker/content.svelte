<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { MorphAlign, MorphSide } from '../popover-morph.svelte';

	export interface DateRangePickerContentProps {
		/** Move focus to the active calendar date when opened. Default true. */
		autoFocus?: boolean;
		/** Preferred side of the trigger. Flips when there is no room. Default: "bottom" */
		side?: MorphSide;
		/** Lines the panel up with the trigger's start or end edge. Default: "start" */
		align?: MorphAlign;
		/** Gap between trigger and panel, in px. Default 8. */
		sideOffset?: number;
		/** Panel corner radius, in px. Default 16 (rounded-2xl). */
		radius?: number;
		/** Draw the surface shadow. Default true. */
		shadow?: boolean;
		/**
		 * Runs after the portalled surface is positioned and visible. Passing it
		 * hands focus to the caller alongside the calendar focus.
		 */
		onOpenAutoFocus?: (content: HTMLDivElement) => void;
		/** Element to focus when the trigger opens the panel by keyboard, as a getter. */
		initialFocus?: () => HTMLElement | null | undefined;
		/** Classes merged onto the panel surface. */
		class?: string;
		children?: Snippet;
	}

	function focusCalendarDate(content: HTMLDivElement | null) {
		const grid = Array.from(content?.querySelectorAll<HTMLElement>('[role="grid"]') ?? []).find(
			(element) => !element.closest('[inert]')
		);
		const target = grid?.querySelector<HTMLElement>('button[tabindex="0"]') ?? grid;
		target?.focus({ preventScroll: true });
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import MorphPopoverContent from '../popover-morph-content.svelte';
	import { cn } from '../../../utils';
	import { useDateRangePickerContext } from './context.svelte';

	let {
		autoFocus = true,
		side,
		align,
		sideOffset,
		radius,
		shadow = false,
		onOpenAutoFocus,
		initialFocus,
		class: className,
		children
	}: DateRangePickerContentProps = $props();

	const ctx = useDateRangePickerContext('DateRangePickerContent');

	// A rapid reopen can revive the exiting surface before it unmounts.
	// That surface already ran its positioned callback, so focus it here too.
	$effect(() => {
		if (ctx.open && autoFocus) {
			void tick().then(() => focusCalendarDate(ctx.contentEl));
		}
	});
</script>

<MorphPopoverContent
	side={side ?? 'bottom'}
	align={align ?? 'start'}
	{sideOffset}
	{radius}
	{shadow}
	{initialFocus}
	class={cn(
		// On phones, fade the full calendar in so the clip cannot hide controls
		// or cut their tap targets while the panel is visible.
		'w-80 max-w-[calc(100vw-1.5rem)] max-sm:[clip-path:none]!',
		className
	)}
	onOpenAutoFocus={(content) => {
		ctx.registerContent(content);
		if (autoFocus) focusCalendarDate(content);
		onOpenAutoFocus?.(content);
	}}
>
	{@render children?.()}
</MorphPopoverContent>
