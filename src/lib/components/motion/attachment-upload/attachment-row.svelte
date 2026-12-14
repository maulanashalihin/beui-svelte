<script lang="ts" module>
	import type { Translate } from './messages';
	import type { AttachmentUploadItem, AttachmentUploadKind } from './types';

	export interface AttachmentRowProps {
		/** The attachment this row shows. */
		item: AttachmentUploadItem;
		/** Whether this audio attachment is playing. */
		playing: boolean;
		/** Whether an upload is in flight for this row. */
		uploading: boolean;
		/** Whether the upload just completed (the check shows briefly). */
		uploadComplete: boolean;
		/** Whether the upload failed. */
		failed: boolean;
		/** Whether the row is on its way out. */
		removing: boolean;
		/** Position in the current arrival batch, or -1 for pre-existing rows. */
		arrivalIndex: number;
		/** Called with an audio item when its play or pause button is pressed. */
		onAudioToggle?: (item: AttachmentUploadItem) => void;
		/** Called with the item when its image thumbnail is activated. */
		onImagePreview: (item: AttachmentUploadItem) => void;
		/** Called with the item when its remove action is pressed. */
		onRemove: (item: AttachmentUploadItem) => void;
		/** Called with a failed item when its retry button is pressed. Shows the button. */
		onRetry?: (item: AttachmentUploadItem) => void;
		/** Classes merged onto the row element. */
		class?: string;
		/** The attachment-upload translator. */
		t: Translate;
	}

	const WAVEFORM_BARS = [
		18, 31, 24, 39, 30, 43, 27, 18, 9, 29, 38, 24, 34, 18, 26, 37, 21, 14, 7, 11, 22, 35, 18, 26,
		41, 29, 17, 33
	].map((height, index) => ({ id: `wave-${index}-${height}`, height }));
</script>

<script lang="ts">
	import {
		ExternalLink,
		FileImage,
		Link as LinkIcon,
		Mic,
		Paperclip,
		Pause,
		Play
	} from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useLocale } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import ImageThumbnail from './image-thumbnail.svelte';
	import RowAction, { type RowActionState } from './row-action.svelte';
	import { formatBytes, formatDuration, ITEM_DURATION_MS, UPLOAD_PROGRESS_MS } from './utils';

	let {
		item,
		playing,
		uploading,
		uploadComplete,
		failed,
		removing,
		arrivalIndex,
		onAudioToggle,
		onImagePreview,
		onRemove,
		onRetry,
		class: className,
		t
	}: AttachmentRowProps = $props();

	const { locale } = useLocale();
	const reduce = useReducedMotion();

	const size = $derived(formatBytes(item.size, locale));
	const progress = $derived(
		item.duration && item.duration > 0
			? Math.min(1, Math.max(0, (item.currentTime ?? 0) / item.duration))
			: 0
	);
	const actionState = $derived<RowActionState>(
		removing
			? 'removing'
			: uploading
				? 'uploading'
				: uploadComplete
					? 'complete'
					: failed
						? 'failed'
						: 'idle'
	);
	const arrivalDelayMs = $derived(Math.min(Math.max(arrivalIndex, 0), 5) * 55);
	const showUploadProgress = $derived(uploading || uploadComplete);

	const uploadTween = new Tween(0, { duration: UPLOAD_PROGRESS_MS, easing: easeOut });
	$effect(() => {
		if (!showUploadProgress) return;
		uploadTween.set(1, {
			duration: reduce.current ? 100 : UPLOAD_PROGRESS_MS,
			easing: easeOut
		});
	});

	const playScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let playPressed = $state(false);
	$effect(() => {
		playScale.target = playPressed && !reduce.current ? 0.94 : 1;
	});

	function rowIn(
		_node: HTMLElement,
		params: { reduce: boolean; delayMs: number; offsetY: number; scaled: boolean }
	) {
		return {
			duration: params.reduce ? ITEM_DURATION_MS : 280,
			delay: params.reduce ? 0 : params.delayMs,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * params.offsetY}px) scale(${params.scaled ? 0.985 + 0.015 * tt : 1});`
		};
	}
	function rowOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 160,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * -4}px);`
		};
	}
	function iconSwap(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : ITEM_DURATION_MS,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: scale(${0.8 + 0.2 * tt});`
		};
	}
</script>

{#snippet attachmentIcon(kind: AttachmentUploadKind)}
	{#if kind === 'link'}
		<LinkIcon class="size-4" />
	{:else if kind === 'image'}
		<FileImage class="size-4" />
	{:else if kind === 'audio'}
		<Mic class="size-4" />
	{:else}
		<Paperclip class="size-4" />
	{/if}
{/snippet}

<li
	in:rowIn={{
		reduce: reduce.current,
		delayMs: arrivalIndex >= 0 ? arrivalDelayMs : 0,
		offsetY: arrivalIndex >= 0 ? -16 : 6,
		scaled: arrivalIndex >= 0
	}}
	out:rowOut={{ reduce: reduce.current }}
	class={cn('flex min-h-14 items-center gap-1 rounded-2xl bg-muted/70 p-1', className)}
>
	<div
		class="relative isolate flex min-w-0 flex-1 items-center gap-3 self-stretch overflow-hidden rounded-xl bg-background px-2 py-1"
	>
		{#if failed}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 -z-10 bg-destructive/10"
			></span>
		{/if}

		{#if item.kind === 'image'}
			<ImageThumbnail {item} onPreview={onImagePreview} {t} />
		{:else}
			<span
				aria-hidden="true"
				class="grid size-7 shrink-0 place-items-center text-muted-foreground"
			>
				{@render attachmentIcon(item.kind)}
			</span>
		{/if}

		{#if item.kind === 'audio'}
			<span class="w-9 shrink-0 text-xs tabular-nums text-muted-foreground">
				{formatDuration(item.currentTime)}
			</span>
			<span
				aria-hidden="true"
				class="flex h-11 min-w-0 flex-1 items-center gap-[3px] overflow-hidden"
			>
				{#each WAVEFORM_BARS as bar, index (bar.id)}
					<span
						class={cn(
							'w-[3px] shrink-0 rounded-full',
							index / WAVEFORM_BARS.length <= progress
								? 'bg-primary'
								: 'bg-muted-foreground/35',
							playing && !reduce.current && 'wave-bar'
						)}
						style="height: {bar.height}px; animation-delay: {index * 18}ms;"
					></span>
				{/each}
			</span>
			<span class="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
				{formatDuration(item.duration)}
			</span>
			<button
				type="button"
				aria-label={t(playing ? 'pause' : 'play', { name: item.name })}
				onclick={() => onAudioToggle?.(item)}
				onpointerdown={() => (playPressed = true)}
				onpointerup={() => (playPressed = false)}
				onpointerleave={() => (playPressed = false)}
				onpointercancel={() => (playPressed = false)}
				class="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				style="transform: scale({playScale.current});"
			>
				{#key playing ? 'pause' : 'play'}
					<span
						in:iconSwap={{ reduce: reduce.current }}
						out:iconSwap={{ reduce: reduce.current }}
					>
						{#if playing}
							<Pause class="size-4 fill-current" />
						{:else}
							<Play class="size-4 translate-x-px fill-current" />
						{/if}
					</span>
				{/key}
			</button>
		{:else}
			<span class="min-w-0 flex-1">
				<span class="block truncate text-sm font-medium text-foreground">{item.name}</span>
				{#if failed}
					<span class="block truncate text-[11px] text-destructive">
						{item.error ?? t('uploadFailed')}
					</span>
				{/if}
			</span>
			<span class="shrink-0 text-xs text-muted-foreground">
				{item.kind === 'link' ? t('web') : size}
			</span>
			{#if item.kind === 'link' && item.href}
				<a
					href={item.href}
					target="_blank"
					rel="noreferrer noopener"
					aria-label={t('open', { name: item.name })}
					class="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					<ExternalLink class="size-4" />
				</a>
			{/if}
		{/if}

		{#if showUploadProgress}
			<span
				role="progressbar"
				aria-label={t('uploading', { name: item.name })}
				class="pointer-events-none absolute inset-0 -z-10 origin-left bg-emerald-400/25 dark:bg-emerald-500/20"
				style="transform: scaleX({uploadTween.current});"
			></span>
		{/if}
	</div>

	<RowAction
		label={item.name}
		onClick={() => {
			if (actionState === 'failed') {
				onRetry?.(item);
				return;
			}
			onRemove(item);
		}}
		{actionState}
		retryable={onRetry !== undefined}
		{t}
	/>
</li>

<style>
	.wave-bar {
		animation: beui-attachment-wave 0.55s cubic-bezier(0.16, 1, 0.3, 1) infinite alternate;
	}
	@keyframes beui-attachment-wave {
		from {
			transform: scaleY(0.72);
		}
		to {
			transform: scaleY(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wave-bar {
			animation: none;
		}
	}
</style>
