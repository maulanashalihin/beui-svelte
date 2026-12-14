<script lang="ts" module>
	import type { LightboxImage } from '../morphing-lightbox.svelte';

	export interface ImageViewerFrameProps {
		/** The image to show in the frame. */
		image: LightboxImage;
		/** Index of the image in the gallery, for the slide direction. */
		index: number;
		/** Whether the viewer is open; false plays the exit pose. */
		present: boolean;
		/** Called with -1 or 1 when a swipe crosses the paging threshold. */
		onSwipe: (direction: -1 | 1) => void;
	}

	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, value));
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { EASE_DRAWER, SPRING_LAYOUT } from '../../../ease';
	import { cubicBezier, easeOut } from '../../../easing';
	import { capturePointer, releasePointer } from '../../../touch';
	import { cn } from '../../../utils';
	import { useViewerContext } from './context.svelte';
	import { Minus, Plus } from 'lucide-svelte';

	let { image, index, present, onSwipe }: ImageViewerFrameProps = $props();

	const ctx = useViewerContext('ImageViewerContent');
	const drawerEase = cubicBezier(EASE_DRAWER[0], EASE_DRAWER[1], EASE_DRAWER[2], EASE_DRAWER[3]);
	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};

	let zoom = $state(false);
	let failed = $state(false);
	const session = $derived(`${image.id}-${image.src}`);

	// Direction of travel for the next image swap. The tracked session/index
	// lag one render behind, so the incoming layer is born already travelling
	// the right way; the effect below then catches the tracking up.
	let trackedSession = untrack(() => session);
	let trackedIndex = untrack(() => index);
	let trackedDirection: -1 | 1 = 1;
	const direction = $derived.by(() => {
		if (session === trackedSession) return trackedDirection;
		return index < trackedIndex ? -1 : 1;
	});

	const panX = new Tween(0, { duration: 300, easing: easeOut });
	const panY = new Tween(0, { duration: 300, easing: easeOut });
	const scaleSpring = new Spring(1, layoutOpts);

	// FLIP morph from the thumbnail: progress 0 at the thumbnail's rect, 1 at
	// the frame's own. React's shared-layout element does this natively.
	type MorphPose = { dx: number; dy: number; sx: number; sy: number };
	let morphFrom = $state<MorphPose | null>(null);
	const morphProg = new Spring(1, layoutOpts);
	let morphToken = 0;

	let boundsEl = $state<HTMLDivElement | null>(null);
	let imageBoxEl = $state<HTMLDivElement | null>(null);
	let panLimit = $state({ x: 0, y: 0 });
	const panHelpId = untrack(() => `beui-lightbox-pan-${Math.random().toString(36).slice(2, 10)}`);

	function poseFromThumbnail(target: LightboxImage): MorphPose | null {
		const thumb = ctx.thumbnailEls.get(target.id);
		const box = imageBoxEl;
		if (!thumb || !box || ctx.reduce) return null;
		const thumbRect = thumb.getBoundingClientRect();
		const boxRect = box.getBoundingClientRect();
		if (!boxRect.width || !boxRect.height || !thumbRect.width || !thumbRect.height)
			return null;
		return {
			dx: thumbRect.left - boxRect.left,
			dy: thumbRect.top - boxRect.top,
			sx: thumbRect.width / boxRect.width,
			sy: thumbRect.height / boxRect.height
		};
	}

	// On mount the frame grows out of its thumbnail.
	$effect(() => {
		void imageBoxEl;
		const pose = untrack(() => poseFromThumbnail(image));
		if (!pose) return;
		morphFrom = pose;
		void morphProg.set(0, { instant: true });
		const token = ++morphToken;
		void morphProg.set(1).then(() => {
			if (token === morphToken) morphFrom = null;
		});
	});

	// On close it shrinks back into the thumbnail before unmounting.
	let wasPresent = untrack(() => present);
	$effect(() => {
		const isPresent = present;
		if (isPresent) {
			wasPresent = true;
			return;
		}
		if (!wasPresent) return;
		wasPresent = false;
		const token = ++morphToken;
		const pose = untrack(() => poseFromThumbnail(image));
		if (!pose || ctx.reduce) {
			morphFrom = null;
			void morphProg.set(1, { instant: true });
			return;
		}
		morphFrom = pose;
		void morphProg.set(0).then(() => {
			if (token === morphToken) morphFrom = null;
		});
	});

	const morphTransform = $derived.by(() => {
		const from = morphFrom;
		if (!from) return '';
		const p = morphProg.current;
		const dx = from.dx * (1 - p);
		const dy = from.dy * (1 - p);
		const sx = from.sx + (1 - from.sx) * p;
		const sy = from.sy + (1 - from.sy) * p;
		return `transform: translate(${dx}px, ${dy}px) scale(${sx}, ${sy}); transform-origin: 0 0;`;
	});

	// Stay on the tracked session, and reset zoom, failure and pan per image.
	$effect(() => {
		const currentSession = session;
		const currentIndex = index;
		if (currentSession === trackedSession) return;
		trackedDirection = currentIndex < trackedIndex ? -1 : 1;
		trackedSession = currentSession;
		trackedIndex = currentIndex;
		zoom = false;
		failed = false;
		void panX.set(0, { duration: 0 });
		void panY.set(0, { duration: 0 });
	});

	// How far a zoomed image may pan inside the bounds.
	$effect(() => {
		const bounds = boundsEl;
		const box = imageBoxEl;
		if (!bounds || !box) return;
		const measure = () => {
			if (!boundsEl || !imageBoxEl) return;
			const next = {
				x: Math.max(
					0,
					(imageBoxEl.clientWidth * 2 - boundsEl.clientWidth) / 2
				),
				y: Math.max(
					0,
					(imageBoxEl.clientHeight * 2 - boundsEl.clientHeight) / 2
				)
			};
			panLimit = next;
			const clampedX = clamp(untrack(() => panX.current), -next.x, next.x);
			const clampedY = clamp(untrack(() => panY.current), -next.y, next.y);
			if (clampedX !== untrack(() => panX.current))
				void panX.set(clampedX, { duration: 0 });
			if (clampedY !== untrack(() => panY.current))
				void panY.set(clampedY, { duration: 0 });
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(bounds);
		observer.observe(box);
		return () => observer.disconnect();
	});

	$effect(() => {
		const target = zoom && present ? 2 : 1;
		if (ctx.reduce) void scaleSpring.set(target, { instant: true });
		else scaleSpring.target = target;
	});

	$effect(() => {
		if (present) return;
		void panX.set(0, { duration: ctx.reduce ? 0 : 300, easing: easeOut });
		void panY.set(0, { duration: ctx.reduce ? 0 : 300, easing: easeOut });
	});

	function elastic(value: number, limit: number) {
		if (value > limit) return limit + (value - limit) * 0.08;
		if (value < -limit) return -limit + (value + limit) * 0.08;
		return value;
	}

	type Gesture =
		| { kind: 'swipe'; x: number; y: number; id: number }
		| { kind: 'pan'; x: number; y: number; panX: number; panY: number; id: number };
	let gesture: Gesture | null = null;

	function onImagePointerDown(event: PointerEvent & { currentTarget: HTMLImageElement }) {
		// Swiping the image keeps keyboard focus on the controls.
		event.preventDefault();
		if (!event.isPrimary) return;
		if (zoom) {
			gesture = {
				kind: 'pan',
				x: event.clientX,
				y: event.clientY,
				panX: panX.current,
				panY: panY.current,
				id: event.pointerId
			};
			capturePointer(event.currentTarget, event.pointerId);
		} else {
			gesture = {
				kind: 'swipe',
				x: event.clientX,
				y: event.clientY,
				id: event.pointerId
			};
		}
	}

	function onImagePointerMove(event: PointerEvent & { currentTarget: HTMLImageElement }) {
		const current = gesture;
		if (!current || current.kind !== 'pan' || current.id !== event.pointerId) return;
		void panX.set(
			elastic(current.panX + (event.clientX - current.x), panLimit.x),
			{ duration: 0 }
		);
		void panY.set(
			elastic(current.panY + (event.clientY - current.y), panLimit.y),
			{ duration: 0 }
		);
	}

	function onImagePointerUp(event: PointerEvent & { currentTarget: HTMLImageElement }) {
		const current = gesture;
		if (!current || current.id !== event.pointerId) return;
		gesture = null;
		if (current.kind === 'pan') {
			releasePointer(event.currentTarget, event.pointerId);
			return;
		}
		if (zoom) return;
		const dx = event.clientX - current.x;
		const dy = event.clientY - current.y;
		if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
			onSwipe(dx < 0 ? 1 : -1);
		}
	}

	function onImagePointerCancel(event: PointerEvent & { currentTarget: HTMLImageElement }) {
		if (gesture?.kind === 'pan') releasePointer(event.currentTarget, event.pointerId);
		gesture = null;
	}

	function swapIn(
		_node: HTMLElement,
		params: { direction: number; reduce: boolean }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: params.reduce ? 100 : 280,
			easing: params.reduce ? easeOut : drawerEase,
			css: (t: number) =>
				`opacity: ${params.reduce ? t : 1}; transform: translateX(${(1 - t) * 100 * params.direction}%);`
		};
	}

	function swapOut(
		_node: HTMLElement,
		params: { direction: number; reduce: boolean }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		return {
			duration: params.reduce ? 100 : 280,
			easing: params.reduce ? easeOut : drawerEase,
			css: (t: number) =>
				`opacity: ${params.reduce ? t : 1}; transform: translateX(${(1 - t) * -100 * params.direction}%);`
		};
	}

	function onImageError() {
		if (present) failed = true;
	}

	$effect(() => {
		return () => {
		morphToken++;
		};
	});
</script>

<div class="relative flex min-h-0 flex-1 items-center justify-center">
	<div
		bind:this={boundsEl}
		class="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl"
	>
		<div
			bind:this={imageBoxEl}
			data-lightbox-content=""
			class="relative flex max-h-full max-w-full items-center justify-center"
			style="aspect-ratio: {image.width} / {image.height}; width: min(100%, calc((100dvh - 160px) * {image
				.width / image.height})); {morphTransform}"
		>
			<div class={cn('absolute inset-0', !zoom && 'overflow-hidden')}>
				{#key session}
					<div
						class="absolute inset-0"
						in:swapIn={{ direction, reduce: ctx.reduce }}
						out:swapOut={{ direction, reduce: ctx.reduce }}
					>
						<img
							src={image.src}
							alt={image.alt}
							width={image.width}
							height={image.height}
							draggable={false}
							onerror={onImageError}
							onpointerdown={onImagePointerDown}
							onpointermove={onImagePointerMove}
							onpointerup={onImagePointerUp}
							onpointercancel={onImagePointerCancel}
							class="block h-full w-full select-none object-contain"
							style="transform: translateX({panX.current}px) translateY({panY.current}px) scale({scaleSpring.current}); touch-action: {zoom
								? 'none'
								: 'pan-y'}; cursor: {zoom ? 'grab' : 'auto'};"
						/>
					</div>
				{/key}
			</div>
			{#if failed}
				<p
					role="status"
					class="absolute inset-0 flex items-center justify-center bg-neutral-900 p-4 text-center text-sm text-white"
				>
					{ctx.t('loadError')}
				</p>
			{/if}
		</div>
	</div>
	<button
		type="button"
		aria-label={zoom ? ctx.t('zoomOut') : ctx.t('zoomIn')}
		aria-pressed={zoom}
		aria-describedby={panHelpId}
		onkeydown={(event) => {
			if (!zoom) return;
			const dx =
				event.key === 'ArrowLeft' ? -40 : event.key === 'ArrowRight' ? 40 : 0;
			const dy =
				event.key === 'ArrowUp' ? -40 : event.key === 'ArrowDown' ? 40 : 0;
			if (!dx && !dy) return;
			event.preventDefault();
			event.stopPropagation();
			void panX.set(clamp(panX.current + dx, -panLimit.x, panLimit.x), {
				duration: ctx.reduce ? 0 : 200,
				easing: easeOut
			});
			void panY.set(clamp(panY.current + dy, -panLimit.y, panLimit.y), {
				duration: ctx.reduce ? 0 : 200,
				easing: easeOut
			});
		}}
		onclick={() => {
			const toggleAnim = { duration: ctx.reduce ? 0 : 300, easing: easeOut };
			void panX.set(0, toggleAnim);
			void panY.set(0, toggleAnim);
			zoom = !zoom;
		}}
		class="absolute right-3 bottom-3 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-30"
	>
		{#if zoom}
			<Minus size={18} aria-hidden="true" />
		{:else}
			<Plus size={18} aria-hidden="true" />
		{/if}
	</button>
	<span id={panHelpId} class="sr-only">
		{ctx.t('panHelp')}
	</span>
</div>
