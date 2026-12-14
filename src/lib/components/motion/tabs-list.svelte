<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { TabsVariant } from './tabs.svelte';

	export interface TabsListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the tablist element. */
		class?: string;
		/** Classes merged onto the outer scroll wrapper. */
		wrapperClass?: string;
		children?: Snippet;
	}

	const listClasses: Record<TabsVariant, string> = {
		pill: 'inline-flex items-center gap-1 rounded-full bg-card p-1',
		underline: 'inline-flex items-center gap-1 border-b border-border',
		segment: 'inline-flex items-center gap-0 rounded-full bg-card p-0.5'
	};

	/** Space between a selected-only icon and its label, in pixels. */
	const ICON_GAP = 6;
</script>

<script lang="ts">
	import { ChevronLeft, ChevronRight } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { getContext, untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { TABS_KEY, type TabsContextValue } from './tabs.svelte';

	let {
		children,
		class: className,
		wrapperClass,
		onkeydown,
		...rest
	}: TabsListProps = $props();

	const ctx = getContext<TabsContextValue>(TABS_KEY);
	if (!ctx) throw new Error('TabsList must be used inside <Tabs>');

	const reduce = useReducedMotion();
	const tracked = $derived(ctx.icons === 'selected' && ctx.variant !== 'underline');

	let rootEl = $state<HTMLDivElement | null>(null);
	let viewportEl = $state<HTMLDivElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);
	const viewportId = untrack(() => `beui-tabs-viewport-${Math.random().toString(36).slice(2, 8)}`);
	let edges = $state({ overflow: false, left: false, right: false });

	function measureEdges() {
		const root = rootEl;
		const viewport = viewportEl;
		if (!root || !viewport) return;
		const overflow = viewport.scrollWidth > root.clientWidth + 1;
		const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
		const rtl = getComputedStyle(viewport).direction === 'rtl';
		const fromLeft = Math.max(
			0,
			Math.min(max, rtl ? max + viewport.scrollLeft : viewport.scrollLeft)
		);
		const next = { overflow, left: fromLeft > 1, right: fromLeft < max - 1 };
		if (
			edges.overflow !== next.overflow ||
			edges.left !== next.left ||
			edges.right !== next.right
		)
			edges = next;
	}

	function reveal(tab: HTMLElement | null) {
		const viewport = viewportEl;
		if (!viewport || !tab) return;
		const frame = viewport.getBoundingClientRect();
		const item = tab.getBoundingClientRect();
		const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
		const rtl = getComputedStyle(viewport).direction === 'rtl';
		const fromLeft = Math.max(
			0,
			Math.min(max, rtl ? max + viewport.scrollLeft : viewport.scrollLeft)
		);
		// Keep the selected/focused label clear of the arrows over the faded edges.
		const left = frame.left + (fromLeft > 1 ? 36 : 0);
		const right = frame.right - (fromLeft < max - 1 ? 36 : 0);
		const delta = item.left < left ? item.left - left : item.right > right ? item.right - right : 0;
		// Scroll only this viewport; scrollIntoView can also move the whole page.
		if (delta) viewport.scrollBy({ left: delta, behavior: reduce.current ? 'instant' : 'smooth' });
	}

	// Shared pill springs (folded SPRING_LAYOUT-ish transition 245/36/1.2).
	const pillOpts = { stiffness: 245 / 1.2, damping: 36 / 1.2 };
	const px = new Spring(0, pillOpts);
	const py = new Spring(0, pillOpts);
	const pw = new Spring(0, pillOpts);
	const ph = new Spring(0, pillOpts);
	let pillReady = $state(false);

	function placePill(instantJump: boolean) {
		const list = listEl;
		if (!list) return;
		const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
		const targetTab = tabs.find((tab) => tab.dataset.tabsValue === ctx.value);
		if (!targetTab) return;

		if (tracked) {
			const target = targetTab.parentElement;
			if (!target) return;
			// Measure the settled layout: open the selected icon and fold the
			// rest for one synchronous read, then hand styles back pre-paint.
			const icons = Array.from(
				list.querySelectorAll<HTMLElement>('[role="tab"] > [data-tabs-icon]')
			);
			const saved = icons.map((icon) => [icon.style.width, icon.style.marginRight]);
			for (const icon of icons) {
				const open = icon.parentElement?.parentElement === target;
				icon.style.width = open ? 'auto' : '0px';
				icon.style.marginRight = open ? `${ICON_GAP}px` : '0px';
			}
			const box = {
				x: target.offsetLeft,
				y: target.offsetTop,
				width: target.getBoundingClientRect().width,
				height: target.offsetHeight
			};
			icons.forEach((icon, index) => {
				[icon.style.width, icon.style.marginRight] = saved[index];
			});
			applyPill(box, instantJump);
			if (box.width > 0) ctx.setPlaced(true);
			return;
		}

		const lr = list.getBoundingClientRect();
		const tr = targetTab.getBoundingClientRect();
		applyPill(
			{
				x: tr.left - lr.left + list.scrollLeft,
				y: tr.top - lr.top + list.scrollTop,
				width: tr.width,
				height: tr.height
			},
			instantJump
		);
	}

	function applyPill(box: { x: number; y: number; width: number; height: number }, instantJump: boolean) {
		const jump = instantJump || reduce.current || !pillReady;
		if (jump) {
			void px.set(box.x, { instant: true });
			void py.set(box.y, { instant: true });
			void pw.set(box.width, { instant: true });
			void ph.set(box.height, { instant: true });
		} else {
			px.target = box.x;
			py.target = box.y;
			pw.target = box.width;
			ph.target = box.height;
		}
		pillReady = true;
	}

	$effect(() => {
		const list = listEl;
		if (!list) return;
		// Children may change without a resize; controlled selection must also reveal.
		void ctx.value;
		void children;
		measureEdges();
		const selected = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
		reveal(selected);
		placePill(false);
		syncClipsLoop();
	});

	$effect(() => {
		const root = rootEl;
		const viewport = viewportEl;
		const list = listEl;
		if (!root || !viewport || !list) return;
		const update = () => {
			measureEdges();
			reveal(list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]'));
			placePill(false);
		};
		const observer = new ResizeObserver(update);
		observer.observe(root);
		observer.observe(viewport);
		observer.observe(list);
		viewport.addEventListener('scroll', measureEdges, { passive: true });
		update();
		return () => {
			observer.disconnect();
			viewport.removeEventListener('scroll', measureEdges);
		};
	});

	// Label clip sync: keep the foreground copy clipped to the pill rect.
	let clipRaf = 0;
	function syncClipsLoop() {
		cancelAnimationFrame(clipRaf);
		let frames = 0;
		let stillFrames = 0;
		let previous: { left: number; right: number } | undefined;
		const sync = () => {
			const list = listEl;
			if (!list) return;
			if (ctx.variant === 'underline') return;
			const labels = Array.from(list.querySelectorAll<HTMLElement>('[data-tabs-label]'));
			const lr = list.getBoundingClientRect();
			const pillLeft = lr.left + px.current;
			const pillRight = pillLeft + pw.current;
			const clips = labels.map((label) => {
				const bounds = label.getBoundingClientRect();
				const left = Math.max(0, Math.min(bounds.width, pillLeft - bounds.left));
				const right = Math.max(0, Math.min(bounds.width, bounds.right - pillRight));
				return left + right >= bounds.width
					? 'inset(0 100% 0 0)'
					: `inset(0 ${right}px 0 ${left}px)`;
			});
			labels.forEach((label, index) => {
				if (label.style.clipPath !== clips[index]) label.style.clipPath = clips[index];
			});
			frames++;
			stillFrames =
				previous &&
				Math.abs(pillLeft - previous.left) < 0.01 &&
				Math.abs(pillRight - previous.right) < 0.01
					? stillFrames + 1
					: 0;
			previous = { left: pillLeft, right: pillRight };
			if (reduce.current || (frames > 2 && stillFrames >= 2)) return;
			clipRaf = requestAnimationFrame(sync);
		};
		clipRaf = requestAnimationFrame(sync);
	}

	// Arrow keys move along the list and select as focus arrives, wrapping at
	// the ends; Home and End jump to the first and last enabled tab.
	function onListKeyDown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		onkeydown?.(event as never);
		if (event.defaultPrevented) return;
		const list = listEl;
		if (!list || !(event.target instanceof HTMLElement)) return;
		const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]')).filter(
			(tab) => !tab.disabled && tab.closest('[role="tablist"]') === list
		);
		const at = tabs.indexOf(event.target as HTMLButtonElement);
		if (at < 0) return;
		const rtl = getComputedStyle(list).direction === 'rtl';
		const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
		const back = rtl ? 'ArrowRight' : 'ArrowLeft';
		const next =
			event.key === forward
				? tabs[(at + 1) % tabs.length]
				: event.key === back
					? tabs[(at - 1 + tabs.length) % tabs.length]
					: event.key === 'Home'
						? tabs[0]
						: event.key === 'End'
							? tabs[tabs.length - 1]
							: null;
		if (!next) return;
		event.preventDefault();
		next.focus();
		next.click();
	}

	function scrollByDir(direction: number) {
		const viewport = viewportEl;
		if (viewport)
			viewport.scrollBy({
				left: direction * viewport.clientWidth * 0.8,
				behavior: reduce.current ? 'instant' : 'smooth'
			});
	}

	const controlClass =
		'absolute inset-y-0 z-20 inline-flex w-9 items-center justify-center text-foreground transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-0';
	const surfaceClass = $derived(
		edges.overflow
			? ctx.variant === 'underline'
				? ''
				: 'rounded-full bg-card'
			: ''
	);
</script>

<div
	bind:this={rootEl}
	class={cn(
		'relative isolate flex w-full max-w-full min-w-0 items-center',
		surfaceClass,
		wrapperClass
	)}
>
	{#if edges.overflow}
		<button
			type="button"
			aria-label={ctx.t('scrollLeft')}
			aria-controls={viewportId}
			disabled={!edges.left}
			onclick={() => scrollByDir(-1)}
			class={cn(controlClass, 'left-0 rounded-l-full')}
		>
			<ChevronLeft size={20} aria-hidden="true" />
		</button>
	{/if}
	<div
		bind:this={viewportEl}
		id={viewportId}
		class={cn(
			'w-full min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
			edges.overflow && '[border-radius:inherit]'
		)}
		style={edges.overflow
			? `mask-image: linear-gradient(to right, ${edges.left ? 'transparent, black 40px' : 'black, black 0px'}, ${edges.right ? 'black calc(100% - 40px), transparent' : 'black 100%'});`
			: undefined}
		onfocuscapture={(event) => {
			if (event.target instanceof HTMLElement && event.target.getAttribute('role') === 'tab')
				reveal(event.target);
		}}
	>
		<div
			bind:this={listEl}
			{...rest}
			role="tablist"
			onkeydown={onListKeyDown}
			class={cn(listClasses[ctx.variant], 'relative w-max', className)}
		>
			{#if pillReady && ctx.variant !== 'underline'}
				<span
					aria-hidden="true"
					data-tabs-indicator=""
					class="pointer-events-none absolute top-0 left-0 rounded-full bg-primary"
					style="width: {pw.current}px; height: {ph.current}px; transform: translate({px.current}px, {py.current}px);"
				></span>
			{:else if pillReady && ctx.variant === 'underline'}
				<span
					aria-hidden="true"
					data-tabs-indicator=""
					class="pointer-events-none absolute bottom-0 left-0 h-px bg-primary"
					style="width: {pw.current}px; transform: translateX({px.current}px);"
				></span>
			{/if}
			{@render children?.()}
		</div>
	</div>
	{#if edges.overflow && edges.left}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 rounded-l-[inherit] backdrop-blur-[2px] [mask-image:linear-gradient(to_right,black,transparent)]"
		></span>
	{/if}
	{#if edges.overflow && edges.right}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 rounded-r-[inherit] backdrop-blur-[2px] [mask-image:linear-gradient(to_left,black,transparent)]"
		></span>
	{/if}
	{#if edges.overflow}
		<button
			type="button"
			aria-label={ctx.t('scrollRight')}
			aria-controls={viewportId}
			disabled={!edges.right}
			onclick={() => scrollByDir(1)}
			class={cn(controlClass, 'right-0 rounded-r-full')}
		>
			<ChevronRight size={20} aria-hidden="true" />
		</button>
	{/if}
</div>
