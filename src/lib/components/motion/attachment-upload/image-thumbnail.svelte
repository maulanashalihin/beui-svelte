<script lang="ts" module>
	import type { Translate } from './messages';
	import type { AttachmentUploadItem } from './types';

	export interface ImageThumbnailProps {
		/** The image attachment to show. */
		item: AttachmentUploadItem;
		/** Called with the item when its thumbnail is activated. */
		onPreview: (item: AttachmentUploadItem) => void;
		/** The attachment-upload translator. */
		t: Translate;
	}
</script>

<script lang="ts">
	import { FileImage } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import { imageSource } from './utils';

	let { item, onPreview, t }: ImageThumbnailProps = $props();

	const reduce = useReducedMotion();
	const src = $derived(imageSource(item));

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current ? 0.94 : 1;
	});
</script>

{#snippet previewTip()}
	<span class="block w-32">
		{#if src}
			<img {src} alt="" class="h-20 w-full rounded-xl object-cover" />
		{/if}
		<span
			class="block px-1 pt-1 pb-0.5 text-center text-[11px] font-medium text-muted-foreground"
		>
			{t('clickToPreview')}
		</span>
	</span>
{/snippet}

{#if !src}
	<span
		aria-hidden="true"
		class="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
	>
		<FileImage class="size-4" />
	</span>
{:else}
	<Tooltip side="top" delay={160} class="rounded-2xl p-1 shadow-xl" content={previewTip}>
		<button
			type="button"
			aria-label={t('preview', { name: item.name })}
			onclick={(event) => {
				event.currentTarget.blur();
				onPreview(item);
			}}
			onpointerdown={() => (pressed = true)}
			onpointerup={() => (pressed = false)}
			onpointerleave={() => (pressed = false)}
			onpointercancel={() => (pressed = false)}
			class="group/image relative size-9 shrink-0 overflow-hidden rounded-[10px] bg-muted outline-none ring-1 ring-border/70 focus-visible:ring-2 focus-visible:ring-ring"
			style="transform: scale({scale.current});"
		>
			<img {src} alt="" class="size-full object-cover" />
		</button>
	</Tooltip>
{/if}
