<script lang="ts" module>
	import type { Translate } from './messages';
	import type { AttachmentUploadItem } from './types';

	export interface ImagePreviewDialogProps {
		/** The attachment being previewed, or null when closed. */
		item: AttachmentUploadItem | null;
		/** Called to close the preview. */
		onClose: () => void;
		/** The attachment-upload translator. */
		t: Translate;
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { SPRING_PRESS } from '../../../ease';
	import { useFocusTrap } from '../../../hooks/use-focus-trap.svelte';
	import { usePresence } from '../../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../../portal';
	import { imageSource } from './utils';

	let { item, onClose, t }: ImagePreviewDialogProps = $props();

	const reduce = useReducedMotion();
	const presence = usePresence(
		() => item !== null,
		() => (reduce.current ? 0 : 200)
	);

	let panelEl = $state<HTMLDivElement | null>(null);
	// The close button is the only stop, so Tab stays on it; Escape closes and
	// focus returns to the thumbnail that opened the preview.
	useFocusTrap(
		() => item !== null,
		() => panelEl,
		{ onEscape: () => onClose() }
	);
	useScrollLock(() => item !== null);

	// Keep the last previewed item mounted through its exit, the way React's
	// AnimatePresence retained the exiting element after `item` cleared.
	let lastItem = $state<AttachmentUploadItem | null>(null);
	$effect(() => {
		if (item) lastItem = item;
	});
	const shown = $derived(item ?? (presence.present ? lastItem : null));
	const src = $derived(shown ? imageSource(shown) : undefined);

	const closeScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let closePressed = $state(false);
	$effect(() => {
		closeScale.target = closePressed && !reduce.current ? 0.92 : 1;
	});

	function fadeInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 100 : 200,
			easing: easeOut,
			css: (tt: number) => `opacity: ${tt}`
		};
	}
	function panelInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 100 : 200,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: scale(${0.96 + 0.04 * tt});`
		};
	}
</script>

{#if shown && src}
	{@const previewItem = shown}
	<!-- The wrapper carries no box: both children are `fixed` and resolve
	     against the viewport themselves. Interaction releases in the same
	     commit that starts the exit (inert + pointer-events off). -->
	<div
		use:portal
		inert={!presence.isPresent}
		class="pointer-events-none fixed top-0 left-0 z-[10000] size-0"
	>
		<button
			type="button"
			aria-label={t('closePreview')}
			tabindex={-1}
			in:fadeInOut={{ reduce: reduce.current }}
			out:fadeInOut={{ reduce: reduce.current }}
			style="pointer-events: {presence.isPresent ? 'auto' : 'none'};"
			class="fixed inset-0 size-full cursor-default bg-black/45 backdrop-blur-xl"
			onclick={onClose}
		></button>

		<div class="fixed inset-4 flex items-center justify-center sm:inset-8">
			<div
				bind:this={panelEl}
				tabindex={-1}
				role="dialog"
				aria-modal="true"
				aria-label={t('previewOf', { name: previewItem.name })}
				in:panelInOut={{ reduce: reduce.current }}
				out:panelInOut={{ reduce: reduce.current }}
				style="pointer-events: {presence.isPresent ? 'auto' : 'none'};"
				class="pointer-events-auto relative"
			>
				<img
					{src}
					alt={previewItem.name}
					class="max-h-[90vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
				/>
				<button
					type="button"
					aria-label={t('closePreview')}
					onclick={onClose}
					onpointerdown={() => (closePressed = true)}
					onpointerup={() => (closePressed = false)}
					onpointerleave={() => (closePressed = false)}
					onpointercancel={() => (closePressed = false)}
					class="absolute -top-3 -right-3 grid size-9 place-items-center rounded-full bg-background text-foreground shadow-xl ring-1 ring-border/70 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
					style="transform: scale({closeScale.current});"
				>
					<X class="size-4" />
				</button>
			</div>
		</div>
	</div>
{/if}
