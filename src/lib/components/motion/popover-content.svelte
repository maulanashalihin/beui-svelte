<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { PopoverAlign, PopoverSide } from './popover.svelte';

	export interface PopoverContentProps {
		/** Classes merged onto the panel's content box. */
		class?: string;
		children?: Snippet;
	}

	const CIRCLE_KAPPA = 0.5523;

	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

	interface Rect {
		x: number;
		y: number;
		w: number;
		h: number;
		r: number;
	}
	interface Geo {
		layerW: number;
		layerH: number;
		left: number;
		top: number;
		trigger: Rect;
		panel: Rect;
	}

	// Trigger rect and panel rect in a shared local coordinate box.
	function buildGeo(
		tW: number,
		tH: number,
		cW: number,
		cH: number,
		side: PopoverSide,
		align: PopoverAlign,
		gap: number,
		panelRadius: number
	): Geo {
		const py = side === 'bottom' ? tH + gap : -(gap + cH);
		const px = align === 'start' ? 0 : align === 'end' ? tW - cW : (tW - cW) / 2;

		const left = Math.min(0, px);
		const top = Math.min(0, py);
		const layerW = Math.max(tW, px + cW) - left;
		const layerH = Math.max(tH, py + cH) - top;

		const triggerRadius = Math.min(tH / 2, panelRadius);

		return {
			layerW,
			layerH,
			left,
			top,
			trigger: { x: -left, y: -top, w: tW, h: tH, r: triggerRadius },
			panel: { x: px - left, y: py - top, w: cW, h: cH, r: panelRadius }
		};
	}

	function rectAtProgress(geo: Geo, progress: number): Rect {
		const trigger = geo.trigger;
		const panel = geo.panel;

		return {
			x: lerp(trigger.x, panel.x, progress),
			y: lerp(trigger.y, panel.y, progress),
			w: lerp(trigger.w, panel.w, progress),
			h: lerp(trigger.h, panel.h, progress),
			r: lerp(trigger.r, panel.r, progress)
		};
	}

	function insetFor(rect: Rect, layerW: number, layerH: number) {
		const top = rect.y;
		const right = layerW - (rect.x + rect.w);
		const bottom = layerH - (rect.y + rect.h);
		const left = rect.x;
		return `inset(${top}px ${right}px ${bottom}px ${left}px round ${rect.r}px)`;
	}

	function roundedRectShape(rect: Rect) {
		const radius = Math.max(0, Math.min(rect.r, rect.w / 2, rect.h / 2));
		const control = radius * CIRCLE_KAPPA;
		const x1 = rect.x;
		const y1 = rect.y;
		const x2 = rect.x + rect.w;
		const y2 = rect.y + rect.h;
		const px = (value: number) => `${value.toFixed(3)}px`;

		return (
			`shape(from ${px(x1 + radius)} ${px(y1)}, ` +
			`line to ${px(x2 - radius)} ${px(y1)}, ` +
			`curve to ${px(x2)} ${px(y1 + radius)} with ${px(x2 - radius + control)} ${px(y1)} / ${px(x2)} ${px(y1 + radius - control)}, ` +
			`line to ${px(x2)} ${px(y2 - radius)}, ` +
			`curve to ${px(x2 - radius)} ${px(y2)} with ${px(x2)} ${px(y2 - radius + control)} / ${px(x2 - radius + control)} ${px(y2)}, ` +
			`line to ${px(x1 + radius)} ${px(y2)}, ` +
			`curve to ${px(x1 + radius)} ${px(y2)} with ${px(x1 + radius - control)} ${px(y2)} / ${px(x1)} ${px(y2 - radius + control)}, ` +
			`line to ${px(x1)} ${px(y1 + radius)}, ` +
			`curve to ${px(x1 + radius)} ${px(y1)} with ${px(x1)} ${px(y1 + radius - control)} / ${px(x1 + radius - control)} ${px(y1)}, ` +
			'close)'
		);
	}

	function clipForProgress(geo: Geo, progress: number, supportsShape: boolean) {
		const rect = rectAtProgress(geo, progress);
		return supportsShape ? roundedRectShape(rect) : insetFor(rect, geo.layerW, geo.layerH);
	}

	function roundedRectPath(rect: Rect) {
		const radius = Math.max(0, Math.min(rect.r, rect.w / 2, rect.h / 2));
		const n = (value: number) => value.toFixed(3);
		const x1 = rect.x;
		const y1 = rect.y;
		const x2 = rect.x + rect.w;
		const y2 = rect.y + rect.h;
		const arc = `A${n(radius)} ${n(radius)} 0 0 1`;

		// A zero radius makes every arc degenerate to a line, so this also draws
		// plain rectangles.
		return (
			`M${n(x1 + radius)} ${n(y1)}` +
			`H${n(x2 - radius)}${arc} ${n(x2)} ${n(y1 + radius)}` +
			`V${n(y2 - radius)}${arc} ${n(x2 - radius)} ${n(y2)}` +
			`H${n(x1 + radius)}${arc} ${n(x1)} ${n(y2 - radius)}` +
			`V${n(y1 + radius)}${arc} ${n(x1 + radius)} ${n(y1)}Z`
		);
	}

	// The goo layer is portalled above the page, so its copy of the trigger pill
	// would cover the real trigger's label and focus ring. Punching the trigger
	// back out keeps the real one visible and clips the blur to the layer box.
	// This is a clip path rather than a CSS mask on purpose: WebKit silently
	// ignores `mask: url(#id)` pointing at an SVG <mask> element, which left the
	// label hidden behind the goo in Safari.
	function triggerCutout(geo: Geo) {
		const layer = { x: 0, y: 0, w: geo.layerW, h: geo.layerH, r: 0 };
		return `path(evenodd, "${roundedRectPath(layer)} ${roundedRectPath(geo.trigger)}")`;
	}

	const ALIGN_ORIGIN: Record<PopoverAlign, string> = {
		start: 'left',
		center: 'center',
		end: 'right'
	};
</script>

<script lang="ts">
	import { getContext, onMount, untrack } from 'svelte';
	import { createHoverGesture } from '../../hooks/use-hover-gesture';
	import { portal } from '../../portal';
	import { cn } from '../../utils';
	import { POPOVER_KEY, type PopoverContextValue } from './popover.svelte';
	import { PopoverPositionTracker, type PortalLayout } from './popover-position';

	let { class: className, children }: PopoverContentProps = $props();

	const ctx = getContext<PopoverContextValue>(POPOVER_KEY);
	if (!ctx) throw new Error('PopoverContent must be used within <Popover>');

	// Match the server-rendered nothing, then attach the portal after mount.
	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});

	let measureEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		ctx.contentEl = measureEl;
		return () => {
			if (ctx.contentEl === measureEl) ctx.contentEl = null;
		};
	});

	let layout = $state<PortalLayout | null>(null);
	$effect(() => {
		// Subscribe to the anchor/panel elements so a late-registering trigger
		// re-anchors the tracker.
		void ctx.triggerEl;
		void measureEl;
		const tracker = new PopoverPositionTracker(
			() => ctx.triggerEl,
			() => measureEl,
			(next) => {
				layout = next;
			}
		);
		tracker.start(true);
		return () => tracker.stop();
	});

	let supportsShape = $state(false);
	$effect(() => {
		supportsShape =
			typeof CSS !== 'undefined' &&
			typeof CSS.supports === 'function' &&
			CSS.supports('clip-path', 'shape(from 0px 0px, line to 1px 1px, close)');
	});

	const geo = $derived(
		buildGeo(
			layout?.trigger.width ?? 0,
			layout?.trigger.height ?? 0,
			layout?.content.width ?? 0,
			layout?.content.height ?? 0,
			ctx.side,
			ctx.align,
			ctx.gap,
			ctx.panelRadius
		)
	);

	// Morph the same clip on the goo body and the content, so the whole popover
	// oozes as one and the text reveals with it.
	const clip = $derived(clipForProgress(geo, ctx.progress.current, supportsShape));
	const fadeNow = $derived(ctx.fade.current);

	// While closed, the layer still paints its copy of the trigger pill, and the
	// cutout's antialiased edge leaves a faint rim around the real trigger. Hide
	// it once the close has settled (React keys this off the spring completing).
	let closedAtRest = $state(untrack(() => !ctx.open && ctx.progress.current === 0));
	$effect(() => {
		if (ctx.open) {
			closedAtRest = false;
			return;
		}
		const timer = setTimeout(() => {
			if (!ctx.open) closedAtRest = true;
		}, 320);
		return () => clearTimeout(timer);
	});

	const panelHover = createHoverGesture();

	function onPanelEnter(event: PointerEvent) {
		if (ctx.triggerMode !== 'hover') return;
		if (panelHover.enter(event)) ctx.openHoverSoon();
	}

	function onPanelLeave(event: PointerEvent) {
		if (ctx.triggerMode !== 'hover') return;
		if (panelHover.leave(event)) ctx.scheduleClose();
	}
</script>

{#if clientReady}
	<div
		data-popover-portal=""
		use:portal
		class="pointer-events-none fixed top-0 left-0 z-[9999] isolate size-0"
		style="visibility: {layout && !closedAtRest ? 'visible' : 'hidden'}; transform: translate3d({layout?.trigger
			.left ?? 0}px, {layout?.trigger.top ?? 0}px, 0);"
	>
		<!-- Fully opaque through the morph; carries the fade under reduced motion. -->
		<div class="absolute top-0 left-0" style="opacity: {fadeNow};">
			<!-- Goo filter: blur, sharpen the alpha back into solid shapes, then lay
				the crisp original on top so blobs merge with liquid edges. -->
			<svg aria-hidden="true" width="0" height="0" class="absolute">
				<title>Popover visual effects</title>
				<defs>
					<filter id={ctx.gooId} x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur in="SourceGraphic" stdDeviation={ctx.gooStrength} result="blur" />
						<feColorMatrix
							in="blur"
							mode="matrix"
							values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"
							result="goo"
						/>
						<feComposite in="SourceGraphic" in2="goo" operator="atop" />
					</filter>
				</defs>
			</svg>

			<!-- Goo body: static trigger pill + morphing blob. -->
			<div
				aria-hidden="true"
				class="pointer-events-none absolute z-[-1]"
				style="left: {geo.left}px; top: {geo.top}px; width: {geo.layerW}px; height: {geo.layerH}px;{ctx.reduce
					? ''
					: ` filter: url(#${ctx.gooId});`} clip-path: {triggerCutout(geo)};"
			>
				<div
					class="absolute bg-popover"
					style="left: {geo.trigger.x}px; top: {geo.trigger.y}px; width: {geo.trigger.w}px; height: {geo.trigger.h}px; border-radius: {geo.trigger.r}px;"
				></div>
				<div class="absolute inset-0 bg-popover" style="clip-path: {clip};"></div>
			</div>

			<!-- Content is clipped by the same morph. The portal wrapper stays
				pointer-transparent; only the fully open panel accepts interaction. -->
			<div
				class="pointer-events-none absolute z-10"
				style="left: {geo.left}px; top: {geo.top}px; width: {geo.layerW}px; height: {geo.layerH}px;"
			>
				<div
					inert={!ctx.open}
					class="absolute inset-0"
					style="clip-path: {clip}; pointer-events: {ctx.open ? 'auto' : 'none'};"
				>
					<div
						bind:this={measureEl}
						id={ctx.contentId}
						role="dialog"
						tabindex={-1}
						onpointerenter={onPanelEnter}
						onpointerleave={onPanelLeave}
						style="position: absolute; left: {geo.panel.x}px; top: {geo.panel.y}px; transform-origin: {ALIGN_ORIGIN[
							ctx.align
						]} {ctx.side === 'bottom' ? 'top' : 'bottom'};"
						class={cn(
							'w-max max-w-[min(92vw,20rem)] p-4 text-popover-foreground outline-none',
							className
						)}
					>
						{@render children?.()}
					</div>
				</div>
			</div>
		</div>
	</div>
{/if}
