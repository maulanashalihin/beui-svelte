<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';

	export interface SharedLayoutBgContextValue {
		activeId: string | null;
		setActive: (id: string) => void;
		clearIfNotFocused: () => void;
		register: (id: string, el: HTMLElement) => void;
		unregister: (id: string) => void;
		pillClass: string | undefined;
		pillContainerClass: string | undefined;
		inset: number;
	}

	export const SHARED_LAYOUT_BG_KEY = 'beui-shared-layout-bg';

	export interface SharedLayoutBgProps
		extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Semantic container used for the children. */
		as?: 'div' | 'ul';
		/** Tailwind class applied to the moving pill. Defaults to a subtle foreground tint. */
		pillClass?: string;
		/** Horizontal inset of the pill relative to each row (px). Default 20. */
		inset?: number;
		/** Optional positioning override for the pill wrapper inside each item. */
		pillContainerClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { setContext } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		as = 'div',
		class: className,
		onpointerleave,
		onblur,
		pillClass,
		pillContainerClass,
		inset = 20,
		...rest
	}: SharedLayoutBgProps = $props();

	const reduce = useReducedMotion();
	let activeId = $state<string | null>(null);
	let rootEl = $state<HTMLElement | null>(null);
	const items = new Map<string, HTMLElement>();
	// Focus leaving the list only clears the pill when the pointer is not
	// still resting on an item.
	let hovering = false;

	const pillOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const pillX = new Spring(0, pillOpts);
	const pillY = new Spring(0, pillOpts);
	const pillW = new Spring(0, pillOpts);
	const pillH = new Spring(0, pillOpts);
	let pillOpacity = $state(0);
	let pillReady = $state(false);

	function placePill() {
		untrack(() => placePillInner());
	}

	function placePillInner() {
		const root = rootEl;
		const el = activeId ? items.get(activeId) : undefined;
		if (!root || !el) {
			pillOpacity = 0;
			return;
		}
		const rr = root.getBoundingClientRect();
		const er = el.getBoundingClientRect();
		const box = {
			x: er.left - rr.left + root.scrollLeft - inset,
			y: er.top - rr.top + root.scrollTop,
			width: er.width + inset * 2,
			height: er.height
		};
		const first = !pillReady;
		if (first || reduce.current) {
			void pillX.set(box.x, { instant: true });
			void pillY.set(box.y, { instant: true });
			void pillW.set(box.width, { instant: true });
			void pillH.set(box.height, { instant: true });
		} else {
			pillX.target = box.x;
			pillY.target = box.y;
			pillW.target = box.width;
			pillH.target = box.height;
		}
		pillReady = true;
		pillOpacity = 1;
	}

	$effect(() => {
		void activeId;
		placePill();
	});

	$effect(() => {
		const root = rootEl;
		if (!root) return;
		const observer = new ResizeObserver(() => placePill());
		observer.observe(root);
		for (const el of items.values()) observer.observe(el);
		return () => observer.disconnect();
	});

	const ctx: SharedLayoutBgContextValue = {
		get activeId() {
			return activeId;
		},
		setActive: (id) => {
			hovering = true;
			activeId = id;
		},
		clearIfNotFocused: () => {
			hovering = false;
			if (!rootEl?.contains(document.activeElement)) activeId = null;
		},
		register: (id, el) => {
			items.set(id, el);
			placePill();
		},
		unregister: (id) => {
			items.delete(id);
		},
		get pillClass() {
			return pillClass;
		},
		get pillContainerClass() {
			return pillContainerClass;
		},
		get inset() {
			return inset;
		}
	};
	setContext(SHARED_LAYOUT_BG_KEY, ctx);
</script>

{#snippet content()}
	<span
		aria-hidden="true"
		class={cn(
			'pointer-events-none absolute top-0 left-0 rounded-2xl bg-muted/80',
			ctx.pillClass
		)}
		style="width: {pillW.current}px; height: {pillH.current}px; transform: translate({pillX.current}px, {pillY.current}px); opacity: {pillOpacity}; filter: blur({pillOpacity >= 1 ? 0 : 6}px); transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), filter 200ms cubic-bezier(0.16, 1, 0.3, 1);"
	></span>
	{@render children?.()}
{/snippet}

<svelte:element
	this={as}
	bind:this={rootEl}
	{...rest}
	onpointerleave={(e: PointerEvent & { currentTarget: HTMLElement }) => {
		hovering = false;
		// Keep the pill on a focused item so keyboard position stays visible.
		if (!rootEl?.contains(document.activeElement)) activeId = null;
		onpointerleave?.(e);
	}}
	onblurcapture={(e: FocusEvent & { currentTarget: HTMLElement }) => {
		const next = e.relatedTarget;
		if (!hovering && !(next instanceof Node && rootEl?.contains(next))) activeId = null;
		onblur?.(e as never);
	}}
	class={cn('relative flex w-full flex-col', className)}
>
	{@render content()}
</svelte:element>
