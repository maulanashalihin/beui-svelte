<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuProps
		extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		/** Classes merged onto the list element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import {
		ANIMATED_SIDEBAR_MENU_KEY,
		type AnimatedSidebarMenuContextValue
	} from './context.svelte';

	let {
		class: className,
		onpointerleave: userPointerLeave,
		onfocusout: userFocusOut,
		children,
		...rest
	}: AnimatedSidebarMenuProps = $props();

	const reduce = useReducedMotion();
	const layoutSpring = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	let listEl = $state<HTMLUListElement | null>(null);
	let activeEl = $state<HTMLElement | null>(null);

	// The active pill: one span per menu that springs between the active
	// button's box, the way React's shared-layout pill travels between rows.
	const activeX = new Spring(0, layoutSpring);
	const activeY = new Spring(0, layoutSpring);
	const activeW = new Spring(0, layoutSpring);
	const activeH = new Spring(0, layoutSpring);
	let activeReady = $state(false);

	function setActiveButton(el: HTMLElement, active: boolean) {
		if (active) activeEl = el;
		else if (activeEl === el) activeEl = null;
	}

	const menuCtx = $state<AnimatedSidebarMenuContextValue>(
		untrack(() => ({ activeEl: null, setActiveButton }))
	);
	$effect(() => {
		menuCtx.activeEl = activeEl;
	});
	setContext(ANIMATED_SIDEBAR_MENU_KEY, menuCtx);

	function placeActive(instantJump: boolean) {
		const list = listEl;
		const btn = untrack(() => activeEl);
		if (!list || !btn || !list.contains(btn)) {
			activeReady = false;
			return;
		}
		const lr = list.getBoundingClientRect();
		const br = btn.getBoundingClientRect();
		const box = {
			x: br.left - lr.left + list.scrollLeft,
			y: br.top - lr.top + list.scrollTop,
			width: br.width,
			height: br.height
		};
		const jump = instantJump || reduce.current || !activeReady;
		if (jump) {
			void activeX.set(box.x, { instant: true });
			void activeY.set(box.y, { instant: true });
			void activeW.set(box.width, { instant: true });
			void activeH.set(box.height, { instant: true });
		} else {
			activeX.target = box.x;
			activeY.target = box.y;
			activeW.target = box.width;
			activeH.target = box.height;
		}
		activeReady = true;
	}

	$effect(() => {
		void activeEl;
		placeActive(false);
	});

	// The hover/focus pill: it glides to the row under the pointer (or holding
	// focus) and fades with a blur when the pointer leaves the list.
	const hoverY = new Spring(0, layoutSpring);
	const hoverW = new Spring(0, layoutSpring);
	const hoverOpacity = new Tween(0, { duration: 200, easing: easeOut });
	let hoverReady = $state(false);
	let hoverItem: HTMLElement | null = null;
	let hovering = false;

	function placeHover(jumpFirst: boolean) {
		const item = hoverItem;
		if (!listEl || !item) return;
		const jump = jumpFirst || reduce.current || !hoverReady;
		if (jump) {
			void hoverY.set(item.offsetTop, { instant: true });
			void hoverW.set(item.offsetWidth, { instant: true });
		} else {
			hoverY.target = item.offsetTop;
			hoverW.target = item.offsetWidth;
		}
		hoverReady = true;
	}

	function clearHover() {
		hoverItem = null;
		void hoverOpacity.set(0, {
			duration: reduce.current ? 0 : 140,
			easing: easeOut
		});
	}

	function findItem(target: EventTarget | null): HTMLElement | null {
		if (!(target instanceof Element) || !listEl) return null;
		const item = target.closest<HTMLElement>('[data-slot="sidebar-menu-item"]');
		return item && item.parentElement === listEl ? item : null;
	}

	function enterItem(item: HTMLElement) {
		hovering = true;
		if (hoverItem !== item) {
			hoverItem = item;
			placeHover(false);
		}
		void hoverOpacity.set(1, {
			duration: reduce.current ? 0 : 200,
			easing: easeOut
		});
	}

	$effect(() => {
		const list = listEl;
		if (!list || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(() => {
			placeHover(false);
			placeActive(false);
		});
		observer.observe(list);
		return () => observer.disconnect();
	});
</script>

<ul
	bind:this={listEl}
	{...rest}
	data-slot="sidebar-menu"
	onpointerover={(event) => {
		const item = findItem(event.target);
		if (item) enterItem(item);
	}}
	onpointerleave={(event) => {
		userPointerLeave?.(event);
		hovering = false;
		// Keep the pill on a focused row so keyboard position stays visible.
		if (!listEl?.contains(document.activeElement)) clearHover();
	}}
	onfocusin={(event) => {
		const item = findItem(event.target);
		if (item) enterItem(item);
	}}
	onfocusout={(event) => {
		userFocusOut?.(event);
		const next = event.relatedTarget;
		if (
			!hovering &&
			!(next instanceof Node && listEl?.contains(next))
		)
			clearHover();
	}}
	class={cn('relative flex w-full min-w-0 list-none flex-col gap-0.5', className)}
>
	{#if activeReady}
		<span
			aria-hidden="true"
			data-sidebar-active-pill=""
			class="pointer-events-none absolute top-0 left-0 rounded-full bg-muted"
			style="width: {activeW.current}px; height: {activeH.current}px; transform: translate({activeX.current}px, {activeY.current}px);"
		></span>
	{/if}
	{#if hoverReady}
		<span
			aria-hidden="true"
			data-sidebar-hover-pill=""
			class="pointer-events-none absolute top-0 left-0 h-9 rounded-full bg-muted/70"
			style="width: {hoverW.current}px; opacity: {hoverOpacity.current}; filter: blur({3 *
				(1 - hoverOpacity.current)}px); transform: translateY({hoverY.current}px);"
		></span>
	{/if}
	{@render children?.()}
</ul>
