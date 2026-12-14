<script lang="ts" module>
	export {
		attachmentUploadMessages,
		type AttachmentUploadMessages
	} from './attachment-upload/messages';
	export type {
		AttachmentRejectReason,
		AttachmentUploadClassNames,
		AttachmentUploadItem,
		AttachmentUploadKind,
		AttachmentUploadStatus
	} from './attachment-upload/types';

	import type { AttachmentUploadMessages as AttachmentMessagesAlias } from './attachment-upload/messages';
	import type {
		AttachmentRejectReason as RejectReasonAlias,
		AttachmentUploadClassNames as ClassNamesAlias,
		AttachmentUploadItem as ItemAlias
	} from './attachment-upload/types';

	export interface AttachmentUploadProps {
		/** The attachment list (`bind:value`). */
		value?: ItemAlias[];
		/** The initial attachment list when uncontrolled. */
		defaultValue?: ItemAlias[];
		/** Called with the full list when attachments are added or removed. */
		onValueChange?: (items: ItemAlias[]) => void;
		/** Called with the new items and their files after files are accepted. */
		onFilesAdded?: (items: ItemAlias[], files: File[]) => void;
		/** Called with files turned away for being too large or over `maxFiles`. */
		onFilesRejected?: (files: File[], reason: RejectReasonAlias) => void;
		/** Called with the item after its remove animation finishes. */
		onRemove?: (item: ItemAlias) => void;
		/** Called with a failed item when its retry button is pressed. Shows the button. */
		onRetry?: (item: ItemAlias) => void;
		/** Id of the audio attachment that shows as playing. */
		playingId?: string;
		/** Called with an audio item when its play or pause button is pressed. */
		onAudioToggle?: (item: ItemAlias) => void;
		/** File types the picker allows, as in the input `accept` attribute. */
		accept?: string;
		/** Allows picking or dropping more than 1 file at a time. Default: true */
		multiple?: boolean;
		/** Most attachments allowed. The dropzone locks once reached. Default: 12 */
		maxFiles?: number;
		/** Largest file size allowed, in bytes. Default: 500 MB */
		maxFileSize?: number;
		/** Turns off the dropzone and file picker. Default: false */
		disabled?: boolean;
		/** Heading inside the dropzone. Default: "Drag and drop or browse files" */
		title?: string;
		/** Line under the dropzone heading. Defaults to the max file size. */
		description?: string;
		/** Heading above the attachment list. Default: "Attachments" */
		attachmentsLabel?: string;
		/** Override any built-in string. `{name}` fills the per-attachment labels; `{count}` and `{max}` fill `limitDescription`; `{size}` fills `description`. */
		labels?: Partial<AttachmentMessagesAlias>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for the dropzone, list and each row. */
		classNames?: ClassNamesAlias;
	}
</script>

<script lang="ts">
	import { Upload } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import AttachmentRow from './attachment-upload/attachment-row.svelte';
	import ImagePreviewDialog from './attachment-upload/image-preview-dialog.svelte';
	import { attachmentUploadMessages as uploadMessages } from './attachment-upload/messages';
	import type { AttachmentUploadItem as AttachmentItem } from './attachment-upload/types';
	import {
		DEFAULT_MAX_FILE_SIZE,
		formatMaxSize,
		inferKind,
		REMOVE_PENDING_MS,
		UPLOAD_COMPLETE_HOLD_MS,
		UPLOAD_PROGRESS_MS
	} from './attachment-upload/utils';

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		onFilesAdded,
		onFilesRejected,
		onRemove,
		onRetry,
		playingId,
		onAudioToggle,
		accept,
		multiple = true,
		maxFiles = 12,
		maxFileSize = DEFAULT_MAX_FILE_SIZE,
		disabled = false,
		title,
		description,
		attachmentsLabel,
		labels,
		class: className,
		classNames
	}: AttachmentUploadProps = $props();

	const t = useMessages('attachmentUpload', uploadMessages, () => labels);
	const { locale } = useLocale();
	const reduce = useReducedMotion();
	const inputId = untrack(() => `beui-attachments-${Math.random().toString(36).slice(2, 10)}`);
	let inputEl = $state<HTMLInputElement | null>(null);
	let dragDepth = 0;
	const ownedUrls = new Set<string>();
	const lifecycleTimers = new Set<ReturnType<typeof setTimeout>>();

	let dragging = $state(false);
	let previewItem = $state<AttachmentItem | null>(null);
	let uploadingIds = $state(new Set<string>());
	let uploadCompleteIds = $state(new Set<string>());
	let removingIds = $state(new Set<string>());

	let internalItems = $state<AttachmentItem[]>(untrack(() => defaultValue ?? []));
	const items = $derived(valueProp === undefined ? internalItems : valueProp);
	function commitItems(next: AttachmentItem[]) {
		if (valueProp === undefined) internalItems = next;
		else valueProp = next;
		onValueChange?.(next);
	}
	const itemsRef = $derived(items);

	$effect(() => {
		return () => {
			for (const url of ownedUrls) URL.revokeObjectURL(url);
			ownedUrls.clear();
			for (const timer of lifecycleTimers) clearTimeout(timer);
			lifecycleTimers.clear();
		};
	});

	const maxReached = $derived(items.length >= maxFiles);

	function scheduleLifecycle(callback: () => void, delay: number) {
		const timer = setTimeout(() => {
			lifecycleTimers.delete(timer);
			callback();
		}, delay);
		lifecycleTimers.add(timer);
	}

	function addFiles(incomingFiles: File[]) {
		if (disabled || incomingFiles.length === 0) return;

		const availableSlots = Math.max(0, maxFiles - items.length);
		if (availableSlots === 0) {
			onFilesRejected?.(incomingFiles, 'max-files');
			return;
		}

		const selectedFiles = incomingFiles.slice(
			0,
			multiple ? availableSlots : Math.min(1, availableSlots)
		);
		const oversized = selectedFiles.filter((file) => file.size > maxFileSize);
		const accepted = selectedFiles.filter((file) => file.size <= maxFileSize);

		if (oversized.length > 0) onFilesRejected?.(oversized, 'too-large');
		if (incomingFiles.length > selectedFiles.length) {
			onFilesRejected?.(incomingFiles.slice(selectedFiles.length), 'max-files');
		}

		const added: AttachmentItem[] = accepted.map((file, index) => {
			const kind = inferKind(file);
			const objectUrl = URL.createObjectURL(file);
			ownedUrls.add(objectUrl);

			return {
				id: `${Date.now()}-${index}-${file.name}`,
				name: file.name,
				kind,
				size: file.size,
				previewUrl: kind === 'image' ? objectUrl : undefined,
				href: objectUrl,
				currentTime: kind === 'audio' ? 0 : undefined,
				duration: kind === 'audio' ? 0 : undefined,
				file
			};
		});

		if (added.length === 0) return;
		commitItems([...items, ...added]);
		const addedIds = added.map((item) => item.id);
		uploadingIds = new Set([...uploadingIds, ...addedIds]);
		scheduleLifecycle(
			() => {
				const nextUploading = new Set(uploadingIds);
				for (const id of addedIds) nextUploading.delete(id);
				uploadingIds = nextUploading;
				uploadCompleteIds = new Set([...uploadCompleteIds, ...addedIds]);
				scheduleLifecycle(() => {
					const nextComplete = new Set(uploadCompleteIds);
					for (const id of addedIds) nextComplete.delete(id);
					uploadCompleteIds = nextComplete;
				}, UPLOAD_COMPLETE_HOLD_MS);
			},
			reduce.current ? 140 : UPLOAD_PROGRESS_MS
		);
		onFilesAdded?.(added, accepted);
	}

	function finalizeRemove(item: AttachmentItem) {
		const ownedUrl = [item.previewUrl, item.href].find(
			(url): url is string => url !== undefined && ownedUrls.has(url)
		);
		if (ownedUrl) {
			URL.revokeObjectURL(ownedUrl);
			ownedUrls.delete(ownedUrl);
		}
		if (previewItem?.id === item.id) previewItem = null;
		const nextUploading = new Set(uploadingIds);
		nextUploading.delete(item.id);
		uploadingIds = nextUploading;
		const nextComplete = new Set(uploadCompleteIds);
		nextComplete.delete(item.id);
		uploadCompleteIds = nextComplete;
		commitItems(itemsRef.filter((entry) => entry.id !== item.id));
		onRemove?.(item);
	}

	function requestRemove(item: AttachmentItem) {
		if (removingIds.has(item.id)) return;

		removingIds = new Set(removingIds).add(item.id);
		scheduleLifecycle(
			() => {
				finalizeRemove(item);
				const nextRemoving = new Set(removingIds);
				nextRemoving.delete(item.id);
				removingIds = nextRemoving;
			},
			reduce.current ? 140 : REMOVE_PENDING_MS
		);
	}

	function resetDrag() {
		dragDepth = 0;
		dragging = false;
	}

	$effect(() => {
		if (previewItem && !items.some((item) => item.id === previewItem?.id)) {
			previewItem = null;
		}
	});

	const uploadOrder = $derived(Array.from(uploadingIds));

	// Dropzone press/drag scale and icon lift.
	const dropScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let dropPressed = $state(false);
	const dragLift = new Tween(0, { duration: 200, easing: easeOut });
	$effect(() => {
		const isReduce = reduce.current;
		dropScale.target = isReduce ? 1 : dropPressed ? 0.995 : dragging ? 1.006 : 1;
		dragLift.set(dragging && !isReduce ? -4 : 0, {
			duration: isReduce ? 0 : 200,
			easing: easeOut
		});
	});
</script>

<div class={cn('w-full', className)}>
	<input
		bind:this={inputEl}
		id={inputId}
		type="file"
		aria-label={t('input')}
		{accept}
		{multiple}
		disabled={disabled || maxReached}
		tabindex={-1}
		class="sr-only"
		onchange={(event) => {
			addFiles(Array.from(event.currentTarget.files ?? []));
			event.currentTarget.value = '';
		}}
	/>

	<button
		type="button"
		disabled={disabled || maxReached}
		data-dragging={dragging}
		onclick={() => inputEl?.click()}
		onpointerdown={() => (dropPressed = true)}
		onpointerup={() => (dropPressed = false)}
		onpointerleave={() => (dropPressed = false)}
		onpointercancel={() => (dropPressed = false)}
		ondragenter={(event) => {
			if (disabled || maxReached) return;
			event.preventDefault();
			dragDepth += 1;
			dragging = true;
		}}
		ondragover={(event) => {
			if (disabled || maxReached) return;
			event.preventDefault();
			if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
			dragging = true;
		}}
		ondragleave={(event) => {
			if (disabled || maxReached) return;
			event.preventDefault();
			dragDepth = Math.max(0, dragDepth - 1);
			if (dragDepth === 0) dragging = false;
		}}
		ondrop={(event) => {
			if (disabled || maxReached) return;
			event.preventDefault();
			resetDrag();
			addFiles(Array.from(event.dataTransfer?.files ?? []));
		}}
		class={cn(
			'group relative isolate flex min-h-52 w-full flex-col items-center justify-center overflow-hidden rounded-3xl bg-muted/65 p-2 text-center outline-none',
			'transition-colors duration-200 hover:bg-muted/85',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'data-[dragging=true]:bg-muted',
			'disabled:pointer-events-none disabled:opacity-55',
			classNames?.dropzone
		)}
		style="transform: scale({dropScale.current});"
	>
		<span
			aria-hidden="true"
			class="absolute inset-2 -z-10 rounded-2xl border border-dashed border-muted-foreground/25 bg-background transition-[border-color,background-color] duration-200 group-hover:border-muted-foreground/45 group-data-[dragging=true]:border-foreground/65 group-data-[dragging=true]:bg-muted/20"
		></span>
		<span
			aria-hidden="true"
			class="mb-3 grid size-11 place-items-center rounded-full bg-muted text-foreground transition-colors duration-200 group-hover:bg-muted/80 group-data-[dragging=true]:bg-primary group-data-[dragging=true]:text-primary-foreground"
			style="transform: translateY({dragLift.current}px) scale({dragging && !reduce.current ? 1.08 : 1});"
		>
			<Upload class="size-[18px]" />
		</span>
		<span class="text-sm font-medium tracking-[-0.01em] text-foreground">
			{maxReached ? t('limitTitle') : (title ?? t('title'))}
		</span>
		<span class="mt-1 text-xs leading-5 text-muted-foreground">
			{maxReached
				? t('limitDescription', { count: items.length, max: maxFiles })
				: (description ?? t('description', { size: formatMaxSize(maxFileSize, locale) }))}
		</span>
	</button>

	{#if items.length > 0}
		<section class="mt-8" aria-labelledby={`${inputId}-attachments`}>
			<h3 id={`${inputId}-attachments`} class="text-sm font-medium text-foreground">
				{attachmentsLabel ?? t('attachments')}
			</h3>

			<ul class={cn('mt-3 space-y-2', classNames?.list)}>
				{#each items as item (item.id)}
					<AttachmentRow
						{item}
						playing={playingId === item.id}
						uploading={uploadingIds.has(item.id) || item.status === 'uploading'}
						uploadComplete={uploadCompleteIds.has(item.id) || item.status === 'complete'}
						failed={item.status === 'failed'}
						removing={removingIds.has(item.id)}
						arrivalIndex={uploadOrder.indexOf(item.id)}
						{onAudioToggle}
						onImagePreview={(previewed) => (previewItem = previewed)}
						onRemove={requestRemove}
						{onRetry}
						class={classNames?.row}
						{t}
					/>
				{/each}
			</ul>
		</section>
	{/if}

	<ImagePreviewDialog item={previewItem} onClose={() => (previewItem = null)} {t} />
</div>
