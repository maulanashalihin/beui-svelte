<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface SortableListHandleProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the handle button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { GripVertical } from 'lucide-svelte';
	import { cn } from '../../../utils';
	import {
		useSortableListContext,
		useSortableListItemContext,
		type MoveDirection
	} from './context.svelte';

	let {
		class: className,
		children,
		disabled,
		onpointerdown,
		onkeydown,
		style,
		'aria-label': ariaLabel,
		'aria-describedby': describedBy,
		...rest
	}: SortableListHandleProps = $props();

	const ctx = useSortableListContext('SortableListHandle');
	const item = useSortableListItemContext('SortableListHandle');

	const unavailable = $derived(Boolean(disabled) || ctx.disabled);
	const cursorStyle = $derived(
		unavailable ? undefined : item.dragging ? 'grabbing' : 'grab'
	);
	const describedByText = $derived(
		[ctx.instructions, describedBy].filter(Boolean).join(' ')
	);

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		onpointerdown?.(event);
		if (!event.defaultPrevented && !unavailable && event.button === 0) {
			event.currentTarget.focus({ preventScroll: true });
			item.startDrag(event, event.currentTarget);
		}
	}

	function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
		onkeydown?.(event);
		if (
			event.defaultPrevented ||
			unavailable ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return;
		const direction: MoveDirection | null =
			event.key === 'ArrowUp'
				? -1
				: event.key === 'ArrowDown'
					? 1
					: event.key === 'Home'
						? 'first'
						: event.key === 'End'
							? 'last'
							: null;
		if (direction !== null) {
			event.preventDefault();
			ctx.move(item.id, direction);
		}
	}
</script>

<button
	{...rest}
	type="button"
	disabled={unavailable}
	data-sortable-id={item.id}
	aria-label={ariaLabel ?? ctx.t('reorder', { item: item.label })}
	aria-describedby={describedByText}
	onpointerdown={onPointerDown}
	onpointermove={(event) => item.moveDrag(event)}
	onpointerup={(event) => item.endDrag(event, false)}
	onpointercancel={(event) => item.endDrag(event, true)}
	onlostpointercapture={(event) => item.endDrag(event, true)}
	onkeydown={onKeyDown}
	class={cn(
		'flex size-9 shrink-0 touch-none items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
		className
	)}
	style="{cursorStyle ? `cursor: ${cursorStyle};` : ''} {style ?? ''}"
>
	{#if children}
		{@render children()}
	{:else}
		<GripVertical size={18} aria-hidden="true" />
	{/if}
</button>
