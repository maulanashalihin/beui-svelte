<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ImageViewerContentProps {
		/** Classes merged onto the viewer dialog panel. */
		class?: string;
		/** Custom header; defaults to the counter and close control. */
		header?: Snippet;
		/** Custom footer; defaults to navigation and the image caption. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { useModalScope } from '../../../hooks/use-modal-scope.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';
	import { VIEWER_KEY, useViewerContext, type ViewerContextValue } from './context.svelte';
	import ImageViewerCaption from './caption.svelte';
	import ImageViewerClose from './close.svelte';
	import ImageViewerCounter from './counter.svelte';
	import LightboxFrame from './frame.svelte';
	import ImageViewerNext from './next.svelte';
	import ImageViewerPrevious from './previous.svelte';

	let {
		class: className,
		header,
		children
	}: ImageViewerContentProps = $props();

	const liveCtx = useViewerContext('ImageViewerContent');

	// Keep the last open image and index for the exit: React's AnimatePresence
	// holds the outgoing subtree (and its context) until the morph completes.
	let lastImage = $state(liveCtx.image);
	let lastIndex = $state(liveCtx.index);
	$effect(() => {
		if (liveCtx.image) {
			lastImage = liveCtx.image;
			lastIndex = liveCtx.index;
		}
	});
	const shownImage = $derived(liveCtx.image ?? lastImage);
	const shownIndex = $derived(liveCtx.image ? liveCtx.index : lastIndex);

	const snapshotCtx = $state<ViewerContextValue>(
		untrack(() => ({
			images: liveCtx.images,
			value: liveCtx.value,
			image: liveCtx.image,
			index: liveCtx.index,
			label: liveCtx.label,
			t: liveCtx.t,
			groupId: liveCtx.groupId,
			reduce: liveCtx.reduce,
			renderCaption: liveCtx.renderCaption,
			select: liveCtx.select,
			move: liveCtx.move,
			thumbnailEls: liveCtx.thumbnailEls
		}))
	);
	$effect(() => {
		snapshotCtx.images = liveCtx.images;
		snapshotCtx.value = liveCtx.image ? liveCtx.value : (shownImage?.id ?? null);
		snapshotCtx.image = shownImage;
		snapshotCtx.index = shownIndex;
		snapshotCtx.label = liveCtx.label;
		snapshotCtx.reduce = liveCtx.reduce;
		snapshotCtx.renderCaption = liveCtx.renderCaption;
	});
	setContext(VIEWER_KEY, snapshotCtx);

	let mounted = $state(false);
	$effect(() => {
		mounted = true;
	});

	let portalEl = $state<HTMLDivElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);

	useModalScope(
		() => Boolean(liveCtx.image),
		() => portalEl,
		() => panelEl,
		() => liveCtx.select(null)
	);

	const presence = usePresence(
		() => Boolean(liveCtx.image),
		() => (untrack(() => liveCtx.reduce) ? 140 : 480)
	);

	const backdropProg = new Tween(0, { duration: 180, easing: easeOut });
	$effect(() => {
		if (liveCtx.image)
			void backdropProg.set(1, {
				duration: liveCtx.reduce ? 100 : 180,
				easing: easeOut
			});
		else
			void backdropProg.set(0, {
				duration: liveCtx.reduce ? 100 : 180,
				easing: easeOut
			});
	});

	// When the image changes under an open viewer, focus that fell out of the
	// panel (or onto a now-disabled control) lands on the first live control.
	let previousId: string | undefined = undefined;
	$effect(() => {
		const currentId = liveCtx.image?.id;
		const previous = previousId;
		previousId = currentId;
		if (!currentId || !previous || !panelEl) return;
		const focused = document.activeElement;
		if (
			!panelEl.contains(focused) ||
			(focused instanceof HTMLButtonElement && focused.disabled)
		) {
			(panelEl.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? panelEl).focus({
				preventScroll: true
			});
		}
	});
</script>

{#if mounted}
	<div bind:this={portalEl} use:portal>
		{#if presence.present && shownImage}
			<button
				type="button"
				tabindex={-1}
				aria-hidden="true"
				onclick={() => liveCtx.select(null)}
				style="pointer-events: {presence.isPresent ? 'auto' : 'none'}; opacity: {backdropProg.current};"
				class="fixed inset-0 z-[100] h-full w-full cursor-default bg-black/90"
			></button>
			<div
				inert={!presence.isPresent}
				class="pointer-events-none fixed inset-3 z-[101] sm:inset-6"
			>
				<div
					bind:this={panelEl}
					role="dialog"
					aria-modal="true"
					aria-label={liveCtx.label}
					tabindex={-1}
					class={cn('flex h-full flex-col outline-none', className)}
					style="pointer-events: {presence.isPresent ? 'auto' : 'none'};"
					onpointerdowncapture={(event) => {
						const target = event.target;
						if (
							target instanceof Element &&
							!target.closest(
								'button, a, input, select, textarea, [data-lightbox-content]'
							)
						) {
							event.preventDefault();
							liveCtx.select(null);
						}
					}}
					onkeydown={(event) => {
						if (
							(event.target instanceof Element &&
								event.target.closest(
									'input, textarea, select, [contenteditable="true"]'
								)) ||
							event.defaultPrevented ||
							event.altKey ||
							event.ctrlKey ||
							event.metaKey ||
							event.shiftKey
						)
							return;
						if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
							event.preventDefault();
							liveCtx.move(event.key === 'ArrowLeft' ? -1 : 1);
						}
					}}
				>
					<div
						data-lightbox-content=""
						class="flex items-center justify-between gap-3 pb-3 text-white"
					>
						{#if header === undefined}
							<ImageViewerCounter />
							<ImageViewerClose />
						{:else}
							{@render header()}
						{/if}
					</div>
					<LightboxFrame
						image={shownImage}
						index={shownIndex}
						present={Boolean(liveCtx.image)}
						onSwipe={(dir) => liveCtx.move(dir)}
					/>
					<div
						data-lightbox-content=""
						class="flex items-center justify-between gap-3 pt-3 text-white"
					>
						{#if children === undefined}
							<ImageViewerPrevious />
							<ImageViewerCaption />
							<ImageViewerNext />
						{:else}
							{@render children()}
						{/if}
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}
