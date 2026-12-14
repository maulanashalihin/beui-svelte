<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface SelectContentProps {
		/** Classes merged onto the options panel. */
		class?: string;
		children?: Snippet;
	}

	export interface ActiveOptionContext {
		activeId: string | undefined;
		glide: boolean;
		setActive: (id: string) => void;
	}

	const PANEL_RADIUS = 16;
	const GAP = 8;
	const LIP = 8;
	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

	/**_detach(t) maps progress [0.4, 1] -> [0, 1]. */
	function detachOf(p: number) {
		return Math.min(1, Math.max(0, (p - 0.4) / 0.6));
	}
</script>

<script lang="ts">
	import { getContext, setContext } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { useListbox } from '../../hooks/use-listbox.svelte';
	import { cn } from '../../utils';
	import { SELECT_ACTIVE_KEY, SELECT_KEY, type SelectContextValue } from './select.svelte';

	let { class: className, children }: SelectContentProps = $props();

	const ctx = getContext<SelectContextValue>(SELECT_KEY);
	if (!ctx) throw new Error('SelectContent must be used within <Select>');

	let panelEl = $state<HTMLDivElement | null>(null);
	let height = $state(0);

	const listbox = useListbox({
		open: () => ctx.open,
		rows: () => ctx.rows,
		selected: () => ctx.value,
		list: () => panelEl
	});
	let glide = $state(true);

	const activeCtx = {
		get activeId() {
			return listbox.activeId;
		},
		get glide() {
			return glide;
		},
		setActive: listbox.moveTo
	};
	setContext(SELECT_ACTIVE_KEY, activeCtx);

	// Keep descendants laid out while hidden, then collapse the footprint
	// after the exit so it cannot extend page scrolling.
	let exiting = $state(false);
	$effect(() => {
		if (!ctx.open && panelEl && !exiting && height > 0) {
			const t = setTimeout(() => (exiting = false), 180);
			return () => clearTimeout(t);
		}
		if (ctx.open) exiting = true;
	});
	const present = $derived(ctx.open || exiting);

	$effect(() => {
		const node = panelEl;
		if (!node || !present) return;
		const measure = () => (height = node.offsetHeight);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	// On open, flip upward when there isn't room below and there's more above.
	$effect(() => {
		if (!ctx.open) return;
		const trigger = document.getElementById(ctx.triggerId);
		const node = panelEl;
		if (!trigger || !node) return;
		const rect = trigger.getBoundingClientRect();
		const h = node.offsetHeight;
		const below = window.innerHeight - rect.bottom;
		const above = rect.top;
		ctx.setPlacement(below < h + 16 && above > below ? 'top' : 'bottom');
	});

	const isTop = $derived(ctx.placement === 'top');
	const progress = $derived(ctx.progress.current);
	const ready = $derived(height > 0 && !ctx.reduce);
	const fromY = $derived(ready ? (isTop ? GAP : -GAP) : 0);
	const detach = $derived(detachOf(progress));
	const y = $derived(lerp(fromY, 0, detach));
	const nearRadius = $derived(ready ? PANEL_RADIUS * detach : PANEL_RADIUS);
	const borderRadius = $derived(
		isTop
			? `${PANEL_RADIUS}px ${PANEL_RADIUS}px ${nearRadius}px ${nearRadius}px`
			: `${nearRadius}px ${nearRadius}px ${PANEL_RADIUS}px ${PANEL_RADIUS}px`
	);
	const clipPath = $derived.by(() => {
		if (!ready) return 'none';
		const reveal = Math.min(1, Math.max(0, progress));
		if (reveal === 1) return 'none';
		const hidden = Math.max(0, (height - LIP) * (1 - reveal));
		const inset = isTop ? `${hidden}px 0 0 0` : `0 0 ${hidden}px 0`;
		const corners = isTop
			? `${PANEL_RADIUS}px ${PANEL_RADIUS}px ${nearRadius}px ${nearRadius}px`
			: `${nearRadius}px ${nearRadius}px ${PANEL_RADIUS}px ${PANEL_RADIUS}px`;
		return `inset(${inset} round ${corners})`;
	});
	const opacity = $derived(
		ctx.reduce ? progress : Math.min(1, progress / 0.12)
	);

	// Shared highlight rect, spring-glided between rows (layoutId in React).
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, hlOpts);
	const hlY = new Spring(0, hlOpts);
	const hlW = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlVisible = $state(false);

	$effect(() => {
		const panel = panelEl;
		const activeId = listbox.activeId;
		if (!panel || !activeId || !ctx.open) {
			hlVisible = false;
			return;
		}
		const item = Array.from(panel.querySelectorAll<HTMLElement>('[data-listbox-id]')).find(
			(el) => el.dataset.listboxId === activeId
		);
		if (!item) {
			hlVisible = false;
			return;
		}
		const pr = panel.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const instantJump = ctx.instant || ctx.reduce || !glide;
		const tx = ir.left - pr.left + panel.scrollLeft;
		const ty = ir.top - pr.top + panel.scrollTop;
		if (instantJump || !hlVisible) {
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
	});
</script>

<div
	bind:this={panelEl}
	id={ctx.listId}
	role="listbox"
	aria-labelledby={ctx.triggerId}
	aria-hidden={!ctx.open || undefined}
	inert={!ctx.open}
	onkeydown={(event) => {
		// Set before the key moves the active option, so its highlight jumps.
		glide = false;
		// Tab leaves the list from the trigger, so focus moves on to the
		// control after the select rather than into the closing panel.
		if (event.key === 'Tab') ctx.close(false, true);
		else listbox.onKeyDown(event);
	}}
	onpointermove={(event) => {
		if (event.pointerType !== 'touch') glide = true;
	}}
	style="visibility: {present ? 'visible' : 'hidden'}; max-height: {present ? 'none' : '0px'}; border-width: {present
		? ''
		: '0px'}; transform: translateY({y}px); clip-path: {clipPath}; border-radius: {borderRadius}; opacity: {opacity}; pointer-events: {ctx.open
		? 'auto'
		: 'none'}; margin-top: {isTop ? 0 : GAP}px; margin-bottom: {isTop ? GAP : 0}px;"
	class={cn(
		'absolute right-0 left-0 z-20 overflow-hidden border border-border bg-background shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)]',
		isTop ? 'bottom-full' : 'top-full',
		className
	)}
>
	{#if hlVisible}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute z-0 rounded-lg bg-foreground/[0.07]"
			style="left: 0; top: 0; width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
		></span>
	{/if}
	<div class="relative p-2">
		{@render children?.()}
	</div>
</div>
