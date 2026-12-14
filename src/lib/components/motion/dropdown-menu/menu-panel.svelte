<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { FocusTarget } from './context.svelte';
	import type { Align, Side } from './placement';

	export interface MenuPanelProps {
		children?: Snippet;
		/** Classes merged onto the panel. */
		class?: string;
		id: string;
		/** The element the panel positions against. */
		anchorEl: HTMLElement | null;
		side: Side;
		align: Align;
		sideOffset: number;
		focus: FocusTarget;
		/** Show without animating; the presence exit carries the same flag. */
		instant: boolean;
		/** Whether the panel is entering (true) or exiting (false). */
		present: boolean;
		labelledBy: string;
		/** Close from a key press (Tab here, Escape via the owner's dismiss). */
		onClose: () => void;
		/** Extra key handling; return true when the key was consumed. */
		onKeyDown?: (event: KeyboardEvent) => boolean;
		onPointerEnter?: () => void;
		/** Registers the panel element with the owner (submenu anchor/panel refs). */
		onRegisterPanel?: (el: HTMLElement | null) => void;
	}

	// The panel grows out of its trigger from this scale and distance.
	const OPEN_SCALE = 0.94;
	const OPEN_TRAVEL = 6;
	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
</script>

<script lang="ts">
	import { getContext, onDestroy, setContext, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';
	import { PopoverPositionTracker, type PortalLayout } from '../popover-position';
	import { createMenuNavigation } from '../menu/use-menu-navigation';
	import { LEVEL_KEY, getRoot, type FocusTarget as MenuFocusTarget, type LevelContextValue } from './context.svelte';
	import { place, type Placement, type Point } from './placement';

	let {
		children,
		class: className,
		id,
		anchorEl,
		side,
		align,
		sideOffset,
		focus,
		instant,
		present,
		labelledBy,
		onClose,
		onKeyDown,
		onPointerEnter,
		onRegisterPanel
	}: MenuPanelProps = $props();

	const root = getRoot('DropdownMenuContent');
	// A submenu panel sits inside its parent panel's tree, so the parent level
	// measures its gap from the parent panel's edge, not from the row in it.
	const parent = getContext<LevelContextValue>(LEVEL_KEY);

	const levelId = untrack(() => `beui-dropdown-menu-level-${Math.random().toString(36).slice(2, 10)}`);
	let panelEl = $state<HTMLDivElement | null>(null);
	let activeId = $state<string | null>(null);
	let glide = $state(true);
	let openSub = $state<string | null>(null);
	let subFocus = $state<MenuFocusTarget>('none');
	let subInstant = $state(false);
	const grace: { current: { polygon: Point[]; until: number } | null } = { current: null };

	$effect(() => {
		onRegisterPanel?.(panelEl);
		return () => onRegisterPanel?.(null);
	});

	const navigate = createMenuNavigation();
	onDestroy(() => navigate.destroy());

	function setOpenSub(next: string | null, nextFocus: MenuFocusTarget = 'none', now?: boolean) {
		subFocus = nextFocus;
		subInstant = now ?? nextFocus !== 'none';
		openSub = next;
	}

	let layout = $state<PortalLayout | null>(null);
	$effect(() => {
		void anchorEl;
		void panelEl;
		const tracker = new PopoverPositionTracker(
			() => anchorEl,
			() => panelEl,
			(next) => {
				layout = next;
			}
		);
		tracker.start(true);
		return () => tracker.stop();
	});

	// Held once placed: an exiting panel stays where it was, even if the
	// trigger scrolls away under it.
	let placement = $state<Placement | null>(null);
	$effect(() => {
		if (!layout || !present) return;
		// A submenu measures its gap from the parent panel's edge, not from the
		// row inside it, so the two panels never touch.
		const edge = parent?.panelEl?.getBoundingClientRect();
		const anchor = edge ? { ...layout.trigger, left: edge.left, width: edge.width } : layout.trigger;
		placement = place(anchor, layout.content, side, align, sideOffset);
	});

	// Waits for the first placement: the panel is `visibility: hidden` until
	// then, and the browser will not focus anything inside it. `present` too:
	// reopening during the exit brings this same panel back.
	const placed = $derived(placement !== null);
	$effect(() => {
		if (!placed || !present || !panelEl || focus === 'none') return;
		if (focus === 'panel') {
			panelEl.focus({ preventScroll: true });
			return;
		}
		const items = Array.from(
			panelEl.querySelectorAll<HTMLElement>(
				`[data-menu-item][data-level="${levelId}"]:not([data-disabled])`
			)
		);
		const target = focus === 'last' ? items[items.length - 1] : items[0];
		target?.focus({ preventScroll: true });
	});

	const levelCtx = $state<LevelContextValue>(
		untrack(() => ({
			levelId,
			present: false,
			panelEl: null,
			activeId: null,
			setActiveId: (next: string | null) => {
				activeId = next;
			},
			glide: true,
			openSub: null,
			setOpenSub,
			subFocus: 'none',
			subInstant: false,
			grace
		}))
	);

	$effect(() => {
		levelCtx.present = present;
		levelCtx.panelEl = panelEl;
		levelCtx.activeId = activeId;
		levelCtx.glide = glide;
		levelCtx.openSub = openSub;
		levelCtx.subFocus = subFocus;
		levelCtx.subInstant = subInstant;
	});

	setContext(LEVEL_KEY, levelCtx);

	// Entrance/exit: the panel starts tucked toward its trigger and springs out
	// of it. `instant` (the keyboard asked) skips the animation entirely.
	const travelTween = new Tween(0, { duration: 200, easing: easeOut });
	const opacityTween = new Tween(0, { duration: 120, easing: easeOut });
	$effect(() => {
		// `instant` is the flag the latest open or close set (React's
		// AnimatePresence `custom`): a keyboard close exits without motion.
		const skip = instant;
		const isPresent = present;
		if (skip) {
			void travelTween.set(isPresent ? 1 : 0, { duration: 0 });
			void opacityTween.set(isPresent ? 1 : 0, { duration: 0 });
			return;
		}
		if (root.reduce) {
			void opacityTween.set(isPresent ? 1 : 0, {
				duration: isPresent ? 150 : 120,
				easing: easeOut
			});
			return;
		}
		void travelTween.set(isPresent ? 1 : 0, { duration: isPresent ? 200 : 120, easing: easeOut });
		void opacityTween.set(isPresent ? 1 : 0, { duration: 120, easing: easeOut });
	});

	// The panel starts tucked toward its trigger and springs out of it.
	const usedSide = $derived(placement?.side ?? side);
	const toward = $derived(usedSide === 'top' || usedSide === 'left' ? 1 : -1);
	const vertical = $derived(usedSide === 'top' || usedSide === 'bottom');
	const travelP = $derived(travelTween.current);
	const styleScale = $derived(
		root.reduce ? 1 : present ? lerp(OPEN_SCALE, 1, travelP) : lerp(1, 0.97, 1 - travelP)
	);
	const styleDist = $derived(
		root.reduce
			? 0
			: present
				? OPEN_TRAVEL * (1 - travelP) * toward
				: (OPEN_TRAVEL / 2) * (1 - travelP) * toward
	);
	const styleX = $derived(vertical ? 0 : styleDist);
	const styleY = $derived(vertical ? styleDist : 0);
	const styleOpacity = $derived(opacityTween.current);

	// Shared highlight rect, spring-glided between rows (layoutId in React):
	// the glide follows the pointer, jumps after a key.
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, hlOpts);
	const hlY = new Spring(0, hlOpts);
	const hlW = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlVisible = $state(false);
	let hlTone = $state<'default' | 'destructive'>('default');

	function measureHighlight() {
		const panel = panelEl;
		const id = activeId;
		if (!panel || !id || !present) {
			hlVisible = false;
			return;
		}
		const item = Array.from(panel.querySelectorAll<HTMLElement>('[data-menu-item]')).find(
			(node) => node.id === id
		);
		if (!item || item.hasAttribute('data-disabled')) {
			hlVisible = false;
			return;
		}
		hlTone = item.dataset.tone === 'destructive' ? 'destructive' : 'default';
		const pr = panel.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const instantJump = instant || root.reduce || !glide || !hlVisible;
		const tx = ir.left - pr.left + panel.scrollLeft;
		const ty = ir.top - pr.top + panel.scrollTop;
		if (instantJump) {
			void hlX.set(tx, { instant: true });
			void hlY.set(ty, { instant: true });
			void hlW.set(ir.width, { instant: true });
			void hlH.set(ir.height, { instant: true });
		} else {
			hlX.target = tx;
			hlY.target = ty;
			hlW.target = ir.width;
			hlH.target = ir.height;
		}
		hlVisible = true;
	}

	$effect(() => {
		void activeId;
		void present;
		void placement;
		measureHighlight();
		const panel = panelEl;
		if (!panel) return;
		panel.addEventListener('scroll', measureHighlight, { passive: true });
		return () => panel.removeEventListener('scroll', measureHighlight);
	});

	function handleKeyDown(event: KeyboardEvent) {
		// Submenus render inside this panel's React tree, so their keys bubble
		// here too. Each panel answers only for its own rows.
		const panel = panelEl;
		const target = event.target as HTMLElement;
		if (!panel || target.closest?.('[data-menu-panel]') !== panel) return;
		// Set before the key moves focus, so the highlight it lands on jumps.
		glide = false;
		if (onKeyDown?.(event)) return;
		if (event.key === 'Tab') {
			event.preventDefault();
			onClose();
			return;
		}
		navigate.navigate(event, panel);
	}
</script>

<div
	use:portal
	bind:this={panelEl}
	id={id}
	role="menu"
	aria-labelledby={labelledBy}
	aria-orientation="vertical"
	tabindex={-1}
	data-menu-panel=""
	data-menu-root={root.menuId}
	data-level={levelId}
	data-side={placement?.side ?? side}
	inert={!present}
	onkeydown={handleKeyDown}
	onpointermove={(event) => {
		if (event.pointerType !== 'touch') glide = true;
	}}
	onfocus={(event) => {
		if (event.target === event.currentTarget) activeId = null;
	}}
	onpointerenter={() => onPointerEnter?.()}
	onpointerleave={(event) => {
		// Leaving the panel drops the highlight, unless the row it sits on
		// owns the open submenu the pointer is heading into.
		if (event.pointerType === 'touch' || openSub) return;
		const panel = panelEl;
		if (panel?.contains(document.activeElement)) panel.focus({ preventScroll: true });
	}}
	style="left: {placement?.left ?? 0}px; top: {placement?.top ?? 0}px; transform-origin: {placement
		?.origin}; max-height: {placement ? `${placement.maxHeight}px` : 'none'}; visibility: {placement
		? 'visible'
		: 'hidden'}; opacity: {styleOpacity}; transform: translate({styleX}px, {styleY}px) scale({styleScale}); pointer-events: {present
		? 'auto'
		: 'none'};"
	class={cn(
		'fixed z-[100] min-w-48 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-2 text-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)] outline-none',
		parent && 'z-[101]',
		className
	)}
>
	{#if hlVisible}
		<span
			aria-hidden="true"
			class={cn(
				'pointer-events-none absolute top-0 left-0 z-0 rounded-lg',
				hlTone === 'destructive' ? 'bg-destructive/10' : 'bg-foreground/[0.07]'
			)}
			style="width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
		></span>
	{/if}
	<div class="relative">
		{@render children?.()}
	</div>
</div>
