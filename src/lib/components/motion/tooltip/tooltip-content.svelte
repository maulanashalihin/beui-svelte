<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { TooltipAlign, TooltipPoint, TooltipSide } from './tooltip-state.svelte';

	export interface TooltipContentProps {
		/** Preferred side of the anchor. Flips when there is no room. Default: "top" */
		side?: TooltipSide;
		/** Alignment along the chosen side. Default: "center" */
		align?: TooltipAlign;
		/** Gap between anchor and tooltip (px). */
		sideOffset?: number;
		/** Draw an arrow pointing at the anchor. */
		arrow?: boolean;
		/** Point within the anchor, as fractions of its rendered width and height. */
		anchorPoint?: TooltipPoint;
		/** Classes merged onto the tooltip surface. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import {
		arrow as arrowMiddleware,
		autoUpdate,
		computePosition,
		flip,
		hide,
		offset,
		shift,
		type Placement,
		type VirtualElement
	} from '@floating-ui/dom';
	import { getContext, onMount } from 'svelte';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';
	import { arrowShape, blend, ARROW_SIZE } from './arrow';
	import TooltipSurface from './tooltip-surface.svelte';
	import { TOOLTIP_KEY, type TooltipState } from './tooltip-state.svelte';

	let {
		side = 'top',
		align = 'center',
		sideOffset,
		arrow = false,
		anchorPoint,
		class: className,
		children
	}: TooltipContentProps = $props();

	const ctx = getContext<TooltipState>(TOOLTIP_KEY);
	if (!ctx) throw new Error('TooltipContent must be used inside <Tooltip>');

	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});

	// Emptiness probe: renders the snippet hidden (and, for `asLabel`, is the
	// accessible-name element itself). React can inspect the node directly;
	// Svelte snippets are opaque, so observe the rendered probe.
	let probeEl = $state<HTMLElement | null>(null);
	$effect(() => {
		const probe = probeEl;
		if (!probe) return;
		const measure = () => {
			ctx.empty = probe.childNodes.length === 0;
		};
		measure();
		const observer = new MutationObserver(measure);
		observer.observe(probe, { childList: true, subtree: true, characterData: true });
		return () => observer.disconnect();
	});

	// Keep the surface mounted through its outro (AnimatePresence's job in React).
	let present = $state(false);
	$effect(() => {
		if (ctx.open && !ctx.empty) {
			present = true;
			return;
		}
		if (!present) return;
		const timer = setTimeout(() => (present = false), ctx.instant ? 0 : 120);
		return () => clearTimeout(timer);
	});

	let floatingEl = $state<HTMLElement | null>(null);
	$effect(() => {
		ctx.floatingEl = floatingEl;
		return () => {
			if (ctx.floatingEl === floatingEl) ctx.floatingEl = null;
		};
	});

	let arrowEl = $state<SVGSVGElement | null>(null);
	let positioned = $state(false);
	let placedSide = $state<TooltipSide>('top');
	$effect(() => {
		if (!positioned) placedSide = side;
	});

	const ORIGIN: Record<TooltipSide, string> = {
		top: 'center bottom',
		bottom: 'center top',
		left: 'right center',
		right: 'left center'
	};

	// followCursor pointer tracking (useTooltipPointer port).
	let cursor: TooltipPoint | null = null;
	let pointerFocus = false;
	let frame: number | null = null;
	let version = 0;

	function schedule() {
		version++;
		if (frame !== null) return;
		frame = requestAnimationFrame(() => {
			frame = null;
			update();
		});
	}

	function update() {
		const anchor = ctx.triggerEl;
		const floating = floatingEl;
		if (!present || !anchor || !floating) return;
		const revision = ++version;
		const currentCursor = ctx.followCursor ? cursor : null;
		const pointX = anchorPoint?.x;
		const pointY = anchorPoint?.y;
		const virtual = Boolean(currentCursor) || pointX !== undefined || pointY !== undefined;
		const reference: Element | VirtualElement = virtual
			? {
					contextElement: anchor,
					getBoundingClientRect: () => {
						const rect = anchor.getBoundingClientRect();
						const x = currentCursor?.x ?? rect.left + rect.width * (pointX ?? 0.5);
						const y = currentCursor?.y ?? rect.top + rect.height * (pointY ?? 0.5);
						return { x, y, left: x, right: x, top: y, bottom: y, width: 0, height: 0 };
					}
				}
			: anchor;
		const preferred: Placement = align === 'center' ? side : `${side}-${align}`;
		const arrowElement = arrow ? arrowEl : null;
		void computePosition(reference, floating, {
			strategy: 'fixed',
			placement: preferred,
			middleware: [
				offset(sideOffset ?? (currentCursor ? 12 : 8)),
				flip({ padding: 8 }),
				shift({ padding: 8 }),
				...(arrowElement ? [arrowMiddleware({ element: arrowElement, padding: 10 })] : []),
				// A label left floating over whatever scrolled into its trigger's place
				// describes nothing there. Points inside a chart move with the chart.
				...(virtual ? [] : [hide({ strategy: 'referenceHidden' })])
			]
		}).then(({ x, y, placement, middlewareData }) => {
			if (version !== revision || !floating.isConnected) return;
			const placed = placement.split('-')[0] as TooltipSide;
			placedSide = placed;
			const dpr = window.devicePixelRatio || 1;
			floating.style.transform = `translate3d(${Math.round(x * dpr) / dpr}px, ${Math.round(y * dpr) / dpr}px, 0)`;
			floating.style.setProperty('--tooltip-origin', ORIGIN[placed]);
			// A box with no size has no clipped state to report, only a missing layout.
			const box = anchor.getBoundingClientRect();
			const clipped =
				Boolean(middlewareData.hide?.referenceHidden) && (box.width > 0 || box.height > 0);
			floating.style.visibility = clipped ? 'hidden' : 'visible';
			floating.dataset.placement = placement;
			const surface = arrowElement?.parentElement;
			if (arrowElement && surface) {
				const { x: ax, y: ay } = middlewareData.arrow ?? {};
				const vertical = placed === 'top' || placed === 'bottom';
				const width = surface.offsetWidth;
				const height = surface.offsetHeight;
				const along = (vertical ? ax : ay) ?? ((vertical ? width : height) - ARROW_SIZE) / 2;
				const style = getComputedStyle(surface);
				const shape = arrowShape({
					side: placed,
					center: along + ARROW_SIZE / 2,
					width,
					height,
					// `rounded-full` resolves to a huge radius; the box clamps it to half its short side.
					radius: Math.min(
						Number.parseFloat(style.borderTopLeftRadius) || 0,
						width / 2,
						height / 2
					),
					border: surface.clientLeft
				});
				Object.assign(arrowElement.style, {
					left: `${-surface.clientLeft}px`,
					top: `${-surface.clientTop}px`,
					right: 'auto',
					bottom: 'auto'
				});
				arrowElement.querySelector('[data-arrow-fill]')?.setAttribute('d', shape.fill);
				arrowElement.querySelector('[data-arrow-stroke]')?.setAttribute('d', shape.stroke);
				arrowElement.style.setProperty('--tooltip-arrow-fill', style.backgroundColor);
				arrowElement.style.setProperty(
					'--tooltip-arrow-stroke',
					blend(style.borderTopColor, style.backgroundColor)
				);
			}
			positioned = true;
		});
	}

	// Positioning observers: floating-ui owns scroll/resize tracking.
	$effect(() => {
		const anchor = ctx.triggerEl;
		const floating = floatingEl;
		if (!present || !anchor || !floating) return;
		const stop = autoUpdate(anchor, floating, schedule);
		const onScroll = () => {
			// A stationary pointer no longer describes the same chart point after scrolling.
			if (ctx.followCursor && cursor) ctx.close();
		};
		window.addEventListener('scroll', onScroll, true);
		schedule();
		return () => {
			stop();
			window.removeEventListener('scroll', onScroll, true);
			version++;
			if (frame !== null) cancelAnimationFrame(frame);
			frame = null;
		};
	});

	// Recompute when placement inputs change.
	$effect(() => {
		void side;
		void align;
		void sideOffset;
		void anchorPoint;
		if (present) schedule();
	});

	// Pointer lifetime belongs to the anchor, including the opening delay.
	$effect(() => {
		const anchor = ctx.triggerEl;
		if (!anchor || !ctx.followCursor) return;
		const point = (event: PointerEvent) => {
			if (event.type === 'pointermove' && event.pointerType === 'touch' && !event.buttons) return;
			cursor = { x: event.clientX, y: event.clientY };
			if (event.type === 'pointerdown') pointerFocus = true;
			schedule();
		};
		const keyboard = () => {
			cursor = null;
			pointerFocus = false;
			schedule();
		};
		const focus = () => {
			if (!pointerFocus) cursor = null;
			pointerFocus = false;
			schedule();
		};
		const leave = () => {
			cursor = null;
		};
		anchor.addEventListener('pointerover', point as EventListener, { passive: true });
		anchor.addEventListener('pointermove', point as EventListener, { passive: true });
		anchor.addEventListener('pointerdown', point as EventListener, { passive: true });
		anchor.addEventListener('pointerleave', leave);
		anchor.addEventListener('pointercancel', leave);
		anchor.addEventListener('keydown', keyboard);
		anchor.addEventListener('focusin', focus);
		return () => {
			cursor = null;
			anchor.removeEventListener('pointerover', point as EventListener);
			anchor.removeEventListener('pointermove', point as EventListener);
			anchor.removeEventListener('pointerdown', point as EventListener);
			anchor.removeEventListener('pointerleave', leave);
			anchor.removeEventListener('pointercancel', leave);
			anchor.removeEventListener('keydown', keyboard);
			anchor.removeEventListener('focusin', focus);
		};
	});

	const ARROW_DEFAULT: Record<TooltipSide, { path: string; style: string }> = {
		top: { path: 'M0 6L6 12L12 6', style: 'top: calc(100% - 6px)' },
		bottom: { path: 'M0 6L6 0L12 6', style: 'bottom: calc(100% - 6px)' },
		left: { path: 'M6 0L12 6L6 12', style: 'left: calc(100% - 6px)' },
		right: { path: 'M6 0L0 6L6 12', style: 'right: calc(100% - 6px)' }
	};
</script>

<!-- The name has to exist while the label is closed, so it lives apart from the surface. -->
<span bind:this={probeEl} id={ctx.asLabel && !ctx.empty ? ctx.labelId : undefined} hidden>
	{@render children?.()}
</span>

{#if clientReady && present}
	<span
		use:portal
		bind:this={floatingEl}
		inert={!ctx.open}
		aria-hidden={!ctx.open || undefined}
		class="pointer-events-none fixed top-0 left-0 z-[9999] w-max"
		style="visibility: hidden; max-width: calc(100vw - 16px);"
	>
		<TooltipSurface
			id={ctx.asLabel ? undefined : ctx.contentId}
			aria-hidden={ctx.asLabel || undefined}
			ready={positioned}
			instant={ctx.instant}
			onpointerenter={() => ctx.onContentEnter()}
			onpointerleave={(event) => ctx.onContentLeave(event)}
			style={ctx.open && !ctx.followCursor ? 'pointer-events: auto;' : 'pointer-events: none;'}
			class={cn(
				'max-w-[min(20rem,calc(100vw-16px))] whitespace-normal break-words',
				arrow && 'relative',
				className
			)}
		>
			{@render children?.()}
			{#if arrow}
				<svg
					bind:this={arrowEl}
					aria-hidden="true"
					width="12"
					height="12"
					viewBox="0 0 12 12"
					class="pointer-events-none absolute overflow-visible"
					style={ARROW_DEFAULT[placedSide].style}
				>
					<path
						data-arrow-fill=""
						d={`${ARROW_DEFAULT[placedSide].path}Z`}
						style="fill: var(--tooltip-arrow-fill, transparent)"
					/>
					<path
						data-arrow-stroke=""
						d={ARROW_DEFAULT[placedSide].path}
						fill="none"
						stroke-width="1"
						style="stroke: var(--tooltip-arrow-stroke, transparent)"
					/>
				</svg>
			{/if}
		</TooltipSurface>
	</span>
{/if}
