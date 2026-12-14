<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface TooltipTriggerProps extends Omit<HTMLButtonAttributes, 'class'> {
		/**
		 * Render `children` inside a box-less wrapper and listen there instead of
		 * rendering a button. The wrapper carries the listeners; put your own
		 * element with its handlers inside. (React clones the child and puts the
		 * aria wiring on it directly — Svelte cannot clone snippets, so the aria
		 * describedby/labelledby lands on the wrapper in this spike port.)
		 */
		asChild?: boolean;
		/** Classes merged onto the rendered button. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { createHoverGesture } from '../../../hooks/use-hover-gesture';
	import { createTapGesture } from '../../../hooks/use-tap-gesture';
	import { focusFromKeyboard, watchModality } from './grace';
	import { TOOLTIP_KEY, type TooltipState } from './tooltip-state.svelte';

	let {
		asChild = false,
		class: className,
		children,
		'aria-describedby': describedByProp,
		'aria-labelledby': labelledByProp,
		...rest
	}: TooltipTriggerProps = $props();

	const ctx = getContext<TooltipState>(TOOLTIP_KEY);
	if (!ctx) throw new Error('TooltipTrigger must be used inside <Tooltip>');

	let el = $state<HTMLElement | null>(null);
	const hover = createHoverGesture();
	const tap = createTapGesture<boolean>();

	function mergeIds(...ids: unknown[]) {
		return ids.filter((value) => typeof value === 'string' && value).join(' ') || undefined;
	}

	const describedBy = $derived(
		ctx.asLabel
			? undefined
			: mergeIds(describedByProp, ctx.open && !ctx.empty ? ctx.contentId : undefined)
	);
	const labelledBy = $derived(
		ctx.asLabel ? (ctx.empty ? labelledByProp : ctx.labelId) : undefined
	);

	// Listeners go on the element itself rather than on props, so a component
	// that owns its own handlers keeps them, and no wrapper element sits
	// between the control and its layout (the asChild wrapper is display:contents).
	$effect(() => {
		// A display:contents wrapper has no box (its rect is 0×0 at the origin),
		// so geometry must read the consumer's own element. Listeners stay on
		// the wrapper and receive everything by bubbling.
		const anchor = (asChild ? (el?.querySelector(':scope > *') ?? el) : el) as HTMLElement | null;
		ctx.triggerEl = anchor;
		if (!anchor || !el) return;

		watchModality();
		// A mouse press dismisses the label and keeps it away until the pointer
		// leaves; hovering a control you just clicked should not bring it back.
		let suppressed = false;
		// Focus that came from the keyboard holds the label open on its own.
		let keyboardFocus = false;

		const entered = (event: PointerEvent) =>
			!(event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget));
		const onOver = (event: PointerEvent) => {
			if (!entered(event)) return;
			if (!hover.enter(event)) return;
			ctx.onContentEnter();
			if (!suppressed) ctx.requestOpen();
		};
		const onOut = (event: PointerEvent) => {
			// `entered` is true when the other end is outside the anchor: for an
			// out event that is exactly a real leave (an inside relatedTarget is
			// only a move between descendants).
			if (!entered(event)) return;
			if (!hover.leave(event)) return;
			suppressed = false;
			if (keyboardFocus) return;
			if (ctx.open && !ctx.followCursor) {
				ctx.startGrace(
					{ x: event.clientX, y: event.clientY },
					anchor,
					ctx.floatingEl
				);
			} else ctx.requestClose();
		};
		const onDown = (event: PointerEvent) => {
			tap.start(event, ctx.open);
			if (event.pointerType === 'mouse') {
				suppressed = true;
				ctx.close();
			}
		};
		// A finger never hovers, and Safari does not focus a button on tap either,
		// so the label is only reachable if the tap itself toggles it. The click
		// carries no pointerType; the pointerdown before it says whether it was a
		// tap, and keyboard activation has none at all.
		const onClick = () => {
			const gesture = tap.take();
			if (!gesture || gesture.pointerType === 'mouse') return;
			if (gesture.state) ctx.close();
			else ctx.openNow();
		};
		const onKey = () => tap.drop();
		const onFocusIn = () => {
			if (!focusFromKeyboard()) return;
			keyboardFocus = true;
			ctx.openNow(true);
		};
		const onFocusOut = (event: FocusEvent) => {
			if (anchor.contains(event.relatedTarget as Node | null)) return;
			const fromKeyboard = keyboardFocus;
			keyboardFocus = false;
			// The inert observer owns this close, even when focus moves first.
			if (anchor.closest('[inert]')) return;
			ctx.finish(fromKeyboard);
		};

		anchor.addEventListener('pointerover', onOver);
		anchor.addEventListener('pointerout', onOut);
		anchor.addEventListener('pointerdown', onDown);
		anchor.addEventListener('pointercancel', tap.drop);
		anchor.addEventListener('click', onClick);
		anchor.addEventListener('keydown', onKey);
		anchor.addEventListener('focusin', onFocusIn);
		anchor.addEventListener('focusout', onFocusOut);
		return () => {
			if (ctx.triggerEl === anchor) ctx.triggerEl = null;
			anchor.removeEventListener('pointerover', onOver);
			anchor.removeEventListener('pointerout', onOut);
			anchor.removeEventListener('pointerdown', onDown);
			anchor.removeEventListener('pointercancel', tap.drop);
			anchor.removeEventListener('click', onClick);
			anchor.removeEventListener('keydown', onKey);
			anchor.removeEventListener('focusin', onFocusIn);
			anchor.removeEventListener('focusout', onFocusOut);
		};
	});
</script>

{#if asChild}
	<span
		class="contents"
		bind:this={el}
		data-state={ctx.open ? 'open' : 'closed'}
		aria-describedby={describedBy}
		aria-labelledby={labelledBy}
	>
		{@render children?.()}
	</span>
{:else}
	<button
		bind:this={el}
		type="button"
		data-state={ctx.open ? 'open' : 'closed'}
		{...rest}
		class={className}
		aria-describedby={describedBy}
		aria-labelledby={labelledBy}
	>
		{@render children?.()}
	</button>
{/if}
