<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ListboxPanelSide = 'top' | 'bottom';
	export type ListboxPanelAlign = 'start' | 'center' | 'end';

	export interface ListboxPanelPlacement {
		/** Preferred side of the field to open on. Default: "bottom" */
		side?: ListboxPanelSide;
		/** Horizontal alignment against the field. Default: "start" */
		align?: ListboxPanelAlign;
		/** Gap between the field and the panel, in px. Default: 6 */
		sideOffset?: number;
		/** Flip to the other side when there is more room there. Default: true */
		avoidCollisions?: boolean;
		/** Classes merged onto the panel element. */
		class?: string;
	}

	export interface ListboxPanelProps extends ListboxPanelPlacement {
		/** `data-<name>-content` and `--<name>-trigger-width` follow this name. */
		name: 'combobox' | 'multi-select';
		/** Whether the panel is open. It stays mounted (clipped shut) while closed. */
		open: boolean;
		/** Whether reduced motion is active: the reveal becomes instant. */
		reduce: boolean;
		/** The field element the panel anchors to. */
		triggerEl: HTMLElement | null;
		/** Registers the panel element with the owner (dismiss checks). */
		onRegisterContent?: (el: HTMLElement | null) => void;
		children?: Snippet;
	}

	const VIEWPORT_PADDING = 8;

	// React springs this reveal with SPRING_MORPH (duration 0.5s, bounce 0.22).
	// Svelte's Spring works in a 0..1 per-frame model, so the pair below is the
	// same physics converted: ω = 2π/0.5 per second, ζ ≈ 0.43 for 22% overshoot,
	// k = (ω/60)², c = 2ζ(ω/60).
	const MORPH_ENTER = { stiffness: 0.044, damping: 0.18 };
</script>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';
	import { PopoverPositionTracker, type PortalLayout } from '../popover-position';

	let {
		name,
		open,
		reduce,
		triggerEl,
		onRegisterContent,
		side = 'bottom',
		align = 'start',
		sideOffset = 6,
		avoidCollisions = true,
		class: className,
		children
	}: ListboxPanelProps = $props();

	let panelEl = $state<HTMLDivElement | null>(null);
	let measureEl = $state<HTMLDivElement | null>(null);
	let clientReady = $state(false);
	let morphReady = $state(false);
	let layout = $state<PortalLayout | null>(null);

	// Fully closed: the close animation has finished, or nothing has opened yet.
	let settledClosed = $state(untrack(() => !open));
	let actualSide = $state<ListboxPanelSide>(untrack(() => side));

	onMount(() => {
		clientReady = true;
		const frame = requestAnimationFrame(() => (morphReady = true));
		return () => cancelAnimationFrame(frame);
	});

	$effect(() => {
		const register = onRegisterContent;
		register?.(panelEl);
		return () => register?.(null);
	});

	$effect(() => {
		void triggerEl;
		void measureEl;
		if (!clientReady || !measureEl) return;
		const tracker = new PopoverPositionTracker(
			() => triggerEl,
			() => measureEl,
			(next) => {
				layout = next;
			}
		);
		tracker.start(true);
		return () => tracker.stop();
	});

	const progress = new Spring(untrack(() => (open ? 1 : 0)), { ...MORPH_ENTER });

	$effect(() => {
		if (!morphReady || reduce) {
			void progress.set(open ? 1 : 0, { instant: true });
			return;
		}
		progress.stiffness = MORPH_ENTER.stiffness;
		progress.damping = MORPH_ENTER.damping;
		progress.target = open ? 1 : 0;
	});

	$effect(() => {
		if (open) {
			settledClosed = false;
			return;
		}
		if (settledClosed) return;
		const timer = setTimeout(
			() => (settledClosed = true),
			reduce ? 0 : 650
		);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		// Preserve the resolved side during exit, so top panels close upward.
		// Once closed it follows the field again, so the next reveal starts
		// from the edge the panel will open on.
		const current = layout;
		if (!current || (!open && !settledClosed)) return;
		if (!avoidCollisions) {
			actualSide = side;
			return;
		}
		const below = window.innerHeight - (current.trigger.top + current.trigger.height);
		const above = current.trigger.top;
		if (side === 'bottom' && below < current.content.height + sideOffset && above > below)
			actualSide = 'top';
		else if (side === 'top' && above < current.content.height + sideOffset && below > above)
			actualSide = 'bottom';
		else actualSide = side;
	});

	const triggerLeft = $derived(layout?.trigger.left ?? 0);
	const triggerWidth = $derived(layout?.trigger.width ?? 0);
	const contentWidth = $derived(layout?.content.width ?? triggerWidth);
	const placeLeft = $derived.by(() => {
		const desired =
			align === 'end'
				? triggerLeft + triggerWidth - contentWidth
				: align === 'center'
					? triggerLeft + (triggerWidth - contentWidth) / 2
					: triggerLeft;
		const maxLeft = Math.max(
			VIEWPORT_PADDING,
			(typeof window === 'undefined' ? 0 : window.innerWidth) - contentWidth - VIEWPORT_PADDING
		);
		return Math.min(Math.max(desired, VIEWPORT_PADDING), maxLeft);
	});

	const placeTop = $derived(
		actualSide === 'bottom' && layout ? layout.trigger.top + layout.trigger.height : 0
	);
	const placeBottom = $derived(
		actualSide === 'top' && layout && typeof window !== 'undefined'
			? window.innerHeight - layout.trigger.top
			: 0
	);

	const clamped = $derived(Math.min(1, Math.max(0, progress.current)));
	// Revealed from the field's edge by a clip, so the panel keeps its size and
	// nothing reflows while it opens. Percentages throughout, so the spring can
	// interpolate every edge.
	const clipPath = $derived(
		actualSide === 'bottom'
			? `inset(0% 0% ${(1 - clamped) * 100}% 0% round 16px)`
			: `inset(${(1 - clamped) * 100}% 0% 0% 0% round 16px)`
	);
	const y = $derived((actualSide === 'bottom' ? sideOffset : -sideOffset) * progress.current);
</script>

{#if clientReady}
	<div
		bind:this={panelEl}
		use:portal
		data-combobox-content={name === 'combobox' ? '' : undefined}
		data-multi-select-content={name === 'multi-select' ? '' : undefined}
		data-side={actualSide}
		aria-hidden={!open || undefined}
		inert={!open}
		style="left: {placeLeft}px; top: {actualSide === 'bottom' ? placeTop : ''}px; bottom: {actualSide ===
		'top'
			? placeBottom
			: ''}px; min-width: {triggerWidth}px; opacity: {clamped}; pointer-events: {open
			? 'auto'
			: 'none'}; transform: translateY({y}px); transform-origin: {actualSide === 'bottom'
			? 'top'
			: 'bottom'}; visibility: {layout ? 'visible' : 'hidden'}; clip-path: {clipPath}; --listbox-trigger-width: {triggerWidth}px; --{name}-trigger-width: {triggerWidth}px;"
		class={cn(
			'fixed z-[9999] w-(--listbox-trigger-width) overflow-hidden rounded-2xl border border-border bg-background text-popover-foreground outline-none will-change-[clip-path,transform]',
			className
		)}
	>
		<div bind:this={measureEl} style="opacity: {clamped};">
			{@render children?.()}
		</div>
	</div>
{/if}
