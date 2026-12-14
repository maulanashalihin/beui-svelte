<script lang="ts" module>
	export interface SankeyChartPlotProps {
		/** Sets the plot height; default 20rem. The layout follows its measured size. */
		class?: string;
		/** Show each node's value under its label when there is room. */
		showValues?: boolean;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useInView } from '../../../hooks/use-in-view.svelte';
	import { cn } from '../../../utils';
	import { useElementSize } from '../xy/use-width.svelte';
	import { emphasis, getSankeyChart } from './context.svelte';
	import type { PlacedNode } from './model';

	let { class: className, showValues = true }: SankeyChartPlotProps = $props();

	const ctx = getSankeyChart('SankeyChartPlot');

	const COLUMN_DELAY = 120;
	const MIN_LABEL_HEIGHT = 12;
	const LABEL_GAP = 8;
	const LABEL_CHAR_WIDTH = 6.6;
	const HIT_SLOP = 4;
	const MIN_HIT = 24;
	const MIN_LINK_HIT = 8;

	const springOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	let plotEl = $state<HTMLDivElement | null>(null);
	let focusedId = $state<string | null>(null);
	let entered = $state(false);

	const inView = useInView(() => plotEl, { once: true, amount: 0.3 });
	const shown = $derived(ctx.reduce || inView.current);

	$effect(() => {
		ctx.plotEl = plotEl;
		return () => {
			ctx.plotEl = null;
		};
	});

	useElementSize(
		() => plotEl,
		(next) => ctx.setSize(next)
	);

	useDismiss({
		open: () => ctx.tooltipOpen,
		onDismiss: () => {
			ctx.setTooltipOpen(false);
			ctx.setActive(null);
		},
		isInside: (target) => Boolean(plotEl?.contains(target)),
		escape: false
	});

	// A focused node that leaves the data hands focus to the tab stop.
	$effect(() => {
		const id = focusedId;
		if (!id || ctx.nodes.some((node) => node.id === id)) return;
		focusedId = null;
		const lost = document.activeElement;
		if (lost === document.body || !plotEl?.contains(lost)) {
			const replacement = ctx.nodes[Math.max(ctx.cursor.activeIndex, 0)];
			if (replacement) ctx.buttons.get(replacement.id)?.focus();
			else plotEl?.focus();
		}
	});

	const gradient = (ctx.gradientId ?? '').replace(/[^\w-]/g, '');

	type NodeState = { y0: Spring<number>; y1: Spring<number> };
	type LinkState = {
		x0: Spring<number>;
		y0: Spring<number>;
		x1: Spring<number>;
		y1: Spring<number>;
		w: Spring<number>;
		draw: Tween<number>;
		drawStarted: boolean;
	};
	let nodeStates = $state(new Map<string, NodeState>());
	let linkStates = $state(new Map<string, LinkState>());
	let lastSizeKey: string | undefined;

	$effect(() => {
		const nodes = ctx.nodes;
		const links = ctx.links;
		const red = ctx.reduce;
		const sizeKey = `${ctx.size.width}x${ctx.size.height}`;
		const resizedNow = lastSizeKey !== undefined && lastSizeKey !== sizeKey;
		lastSizeKey = sizeKey;
		const instant = red || resizedNow;

		let changedN = false;
		const nextN = new Map<string, NodeState>();
		for (const node of nodes) {
			const existing = untrack(() => nodeStates.get(node.id));
			if (existing) {
				nextN.set(node.id, existing);
				if (instant) {
					void existing.y0.set(node.y0, { instant: true });
					void existing.y1.set(node.y1, { instant: true });
				} else {
					void existing.y0.set(node.y0, { instant: true });
					void existing.y1.set(node.y1, { instant: true });
				}
			} else {
				nextN.set(node.id, { y0: new Spring(node.y0, springOpts), y1: new Spring(node.y1, springOpts) });
				changedN = true;
			}
		}
		if (changedN || nextN.size !== untrack(() => nodeStates.size)) nodeStates = nextN;

		let changedL = false;
		const nextL = new Map<string, LinkState>();
		for (const link of links) {
			const existing = untrack(() => linkStates.get(link.id));
			if (existing) {
				nextL.set(link.id, existing);
				if (instant) {
					void existing.x0.set(link.x0, { instant: true });
					void existing.y0.set(link.y0, { instant: true });
					void existing.x1.set(link.x1, { instant: true });
					void existing.y1.set(link.y1, { instant: true });
					void existing.w.set(link.width, { instant: true });
				} else {
					void existing.x0.set(link.x0, { instant: true });
					void existing.y0.set(link.y0, { instant: true });
					void existing.x1.set(link.x1, { instant: true });
					void existing.y1.set(link.y1, { instant: true });
					void existing.w.set(link.width, { instant: true });
				}
			} else {
				const st: LinkState = {
					x0: new Spring(link.x0, springOpts),
					y0: new Spring(link.y0, springOpts),
					x1: new Spring(link.x1, springOpts),
					y1: new Spring(link.y1, springOpts),
					w: new Spring(link.width, springOpts),
					draw: new Tween(red ? 1 : 0, { easing: easeOut }),
					drawStarted: red
				};
				nextL.set(link.id, st);
				changedL = true;
			}
		}
		if (changedL || nextL.size !== untrack(() => linkStates.size)) linkStates = nextL;
	});

	// Draw-in starts when the plot scrolls into view (or immediately if reduced).
	$effect(() => {
		if (!shown) return;
		const red = ctx.reduce;
		for (const link of ctx.links) {
			const st = untrack(() => linkStates.get(link.id));
			if (!st || st.drawStarted) continue;
			st.drawStarted = true;
			if (red) void st.draw.set(1, { duration: 0 });
			else
				void st.draw.set(1, {
					duration: 700,
					delay: link.source.depth * COLUMN_DELAY,
					easing: easeOut
				});
		}
		const maxDepth = ctx.links.reduce((m, l) => Math.max(m, l.source.depth), 0);
		const timer = setTimeout(() => (entered = true), maxDepth * COLUMN_DELAY + 800);
		return () => clearTimeout(timer);
	});

	const lit = $derived(emphasis(ctx.active));
	const neighbours = $derived.by(() => {
		const set = new Set<PlacedNode>();
		if (ctx.active?.type === 'node') {
			for (const link of ctx.links) {
				if (link.source === ctx.active.node) set.add(link.target);
				if (link.target === ctx.active.node) set.add(link.source);
			}
		}
		return set;
	});
	const nodeLit = (node: PlacedNode) => lit.node(node) || neighbours.has(node);
	const linkOpacity = (lightUp: boolean) => (ctx.active ? (lightUp ? 0.6 : 0.08) : 0.32);
	const labelRoom = $derived(ctx.columns > 1 ? ctx.step - ctx.nodeWidth - LABEL_GAP * 2 : ctx.size.width);
	const hitOrder = $derived([...ctx.links].sort((a, b) => b.width - a.width));
	const tabStop = $derived(ctx.nodes[Math.max(ctx.cursor.activeIndex, 0)]?.id);

	function linkPath(st: LinkState) {
		const x0 = st.x0.current;
		const y0 = st.y0.current;
		const x1 = st.x1.current;
		const y1 = st.y1.current;
		const xm = (x0 + x1) / 2;
		return `M ${x0} ${y0} C ${xm} ${y0} ${xm} ${y1} ${x1} ${y1}`;
	}

	function fit(label: string, room: number) {
		const chars = Math.floor(room / LABEL_CHAR_WIDTH);
		if (chars >= label.length) return label;
		if (chars < 4) return null;
		return `${label.slice(0, chars - 1).trimEnd()}…`;
	}

	function register(node: HTMLButtonElement, id: string) {
		ctx.registerButton(id, node);
		return {
			update(next: string) {
				if (next !== id) {
					ctx.registerButton(id, null);
					ctx.registerButton(next, node);
					id = next;
				}
			},
			destroy() {
				ctx.registerButton(id, null);
			}
		};
	}

	function point(event: PointerEvent, id: string) {
		if (event.pointerType === 'touch' ? event.buttons !== 1 : !ctx.canHover) return;
		ctx.setActive(id);
		ctx.setTooltipOpen(true);
	}
	function press(id: string) {
		ctx.setActive(id);
		ctx.setTooltipOpen(true);
	}

	function onKeyDown(event: KeyboardEvent) {
		const target = event.target;
		if (!(target instanceof HTMLButtonElement)) return;
		const current = ctx.nodes.find((node) => node.id === target.dataset.sankeyNode);
		if (!current) return;
		if (event.key === 'Escape') {
			if (!ctx.tooltipOpen) return;
			event.preventDefault();
			ctx.setTooltipOpen(false);
			return;
		}
		const center = (node: PlacedNode) => (node.y0 + node.y1) / 2;
		const column = (depth: number) => ctx.nodes.filter((node) => node.depth === depth);
		let next: PlacedNode | undefined;
		if (event.key === 'Home') next = ctx.nodes[0];
		else if (event.key === 'End') next = ctx.nodes[ctx.nodes.length - 1];
		else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			const same = column(current.depth);
			next = same[same.indexOf(current) + (event.key === 'ArrowUp' ? -1 : 1)];
		} else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			const dir = event.key === 'ArrowLeft' ? -1 : 1;
			for (let d = current.depth + dir; d >= 0 && d < ctx.columns && !next; d += dir) {
				next = column(d).reduce<PlacedNode | undefined>(
					(best, node) =>
						!best ||
						Math.abs(center(node) - center(current)) < Math.abs(center(best) - center(current))
							? node
							: best,
					undefined
				);
			}
		} else return;
		event.preventDefault();
		ctx.setTooltipOpen(true);
		if (next && next !== current) ctx.buttons.get(next.id)?.focus();
		else ctx.setActive(current.id);
	}
</script>

<div class="-m-2 overflow-x-auto overflow-y-hidden p-2">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={plotEl}
		role="group"
		aria-label={ctx.t('nodes', { label: ctx.label })}
		tabindex={-1}
		data-slot="sankey-chart-plot"
		class={cn('relative h-80 w-full min-w-[32rem] outline-none', className)}
		onkeydown={onKeyDown}
		onfocus={(event) => {
			if (event.target instanceof HTMLButtonElement)
				focusedId = event.target.dataset.sankeyNode ?? null;
		}}
		onblur={(event) => {
			if (event.currentTarget.contains(event.relatedTarget as Node)) return;
			focusedId = null;
			ctx.setTooltipOpen(false);
			ctx.setActive(null);
		}}
		onpointerleave={(event) => {
			if (event.pointerType === 'touch') return;
			ctx.setTooltipOpen(false);
			ctx.setActive(null);
		}}
	>
		<svg
			width={ctx.size.width}
			height={ctx.size.height}
			viewBox="0 0 {ctx.size.width} {ctx.size.height}"
			aria-hidden="true"
			class="absolute inset-0 overflow-visible"
		>
			<defs>
				{#each ctx.links as link, i (link.id)}
					{@const st = linkStates.get(link.id)}
					<linearGradient
						id="{gradient}-{i}"
						gradientUnits="userSpaceOnUse"
						x1={st ? st.x0.current : link.x0}
						x2={st ? st.x1.current : link.x1}
					>
						<stop offset="0%" stop-color={link.source.color} />
						<stop offset="100%" stop-color={link.target.color} />
					</linearGradient>
				{/each}
			</defs>
			<g fill="none" pointer-events="none">
				{#each ctx.links as link, i (link.id)}
					{@const st = linkStates.get(link.id)}
					{@const p = st ? st.draw.current : 0}
					<path
						d={st ? linkPath(st) : link.path}
						stroke="url(#{gradient}-{i})"
						stroke-width={Math.max(1, st ? st.w.current : link.width)}
						pathLength={100}
						stroke-dasharray="{Math.max(0, p * 100)} {100 - Math.max(0, p * 100)}"
						style="opacity: {linkOpacity(lit.link(link))}; transition: opacity 160ms cubic-bezier(0.16, 1, 0.3, 1);"
					/>
				{/each}
			</g>
			<g fill="none" stroke="transparent">
				{#each hitOrder as link (link.id)}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<path
						d={link.path}
						stroke-width={Math.max(MIN_LINK_HIT, link.width)}
						pointer-events={shown ? 'stroke' : 'none'}
						class="cursor-pointer"
						onpointerenter={(event) => point(event, link.id)}
						onpointermove={(event) => point(event, link.id)}
						onpointerdown={() => press(link.id)}
					/>
				{/each}
			</g>
			<g pointer-events="none">
				{#each ctx.nodes as node (node.id)}
					{@const st = nodeStates.get(node.id)}
					<rect
						x={node.x0}
						width={node.x1 - node.x0}
						rx={2}
						fill={node.color}
						y={st ? st.y0.current : node.y0}
						height={Math.max(1, st ? st.y1.current - st.y0.current : node.y1 - node.y0)}
						style="opacity: {shown ? (nodeLit(node) ? 1 : 0.3) : 0}; transition: opacity {entered ? 160 : 300}ms cubic-bezier(0.16, 1, 0.3, 1) {entered ? 0 : 100 + node.depth * COLUMN_DELAY}ms;"
					/>
				{/each}
			</g>
			<g class="text-xs" pointer-events="none">
				{#each ctx.nodes as node (node.id)}
					{@const st = nodeStates.get(node.id)}
					{@const h = node.y1 - node.y0}
					{#if h >= MIN_LABEL_HEIGHT}
						{@const text = fit(node.label, labelRoom)}
						{#if text}
							{@const lastCol = ctx.columns > 1 && node.depth === ctx.columns - 1}
							{@const x = lastCol ? node.x0 - LABEL_GAP : node.x1 + LABEL_GAP}
							{@const value = ctx.formatValue(node.value)}
							{@const twoLines =
								showValues &&
								h >= MIN_LABEL_HEIGHT * 2.4 &&
								value.length * LABEL_CHAR_WIDTH <= labelRoom}
							<text
								x={x}
								y={st ? (st.y0.current + st.y1.current) / 2 : (node.y0 + node.y1) / 2}
								text-anchor={lastCol ? 'end' : 'start'}
								dominant-baseline="middle"
								class="fill-foreground stroke-background [paint-order:stroke]"
								stroke-width={3}
								stroke-linejoin="round"
								style="opacity: {shown ? (nodeLit(node) ? 1 : 0.35) : 0}; transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1) {entered ? 0 : 200 + node.depth * COLUMN_DELAY}ms;"
							>
								<tspan x={x} dy={twoLines ? '-0.6em' : 0} class="font-medium">{text}</tspan>
								{#if twoLines}
									<tspan x={x} dy="1.2em" class="fill-muted-foreground tabular-nums">{value}</tspan>
								{/if}
							</text>
						{/if}
					{/if}
				{/each}
			</g>
		</svg>
		{#each ctx.nodes as node (node.id)}
			{@const selected = ctx.tooltipOpen && ctx.active?.type === 'node' && ctx.active.node === node}
			{@const h = Math.max(1, node.y1 - node.y0)}
			{@const hit = Math.max(MIN_HIT, h + HIT_SLOP * 2)}
			<button
				use:register={node.id}
				type="button"
				data-sankey-node={node.id}
				tabindex={node.id === tabStop ? 0 : -1}
				aria-label={[
					node.label,
					ctx.formatValue(node.value),
					node.inValue && node.outValue
						? ctx.t('nodeFlows', { in: ctx.formatValue(node.inValue), out: ctx.formatValue(node.outValue) })
						: null,
					node.description
				]
					.filter(Boolean)
					.join('. ')}
				aria-describedby={selected ? ctx.tooltipId : undefined}
				class="absolute rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				style="left: {node.x0 - HIT_SLOP}px; top: {node.y0 + h / 2 - hit / 2}px; width: {node.x1 - node.x0 + HIT_SLOP * 2}px; height: {hit}px; pointer-events: {shown ? 'auto' : 'none'};"
				onpointerenter={(event) => point(event, node.id)}
				onpointermove={(event) => point(event, node.id)}
				onpointerdown={() => press(node.id)}
				onfocus={() => {
					ctx.cursor.moveTo(node.id);
					ctx.setActive(node.id);
					ctx.setTooltipOpen(true);
				}}
			></button>
		{/each}
		{#if ctx.empty}
			<p class="flex h-full items-center justify-center text-sm text-muted-foreground">{ctx.empty}</p>
		{/if}
	</div>
</div>
