<script lang="ts" module>
	export type FileUploadStatus = 'queued' | 'uploading' | 'success' | 'error';
	export type FileUploadVariant = 'default' | 'centered';

	export type FileUploadItem = {
		/** Unique key for the row in the queue. */
		id: string;
		/** File name shown on the row; its extension picks the icon and kind label. */
		name: string;
		/** File size in bytes, shown next to the kind label. */
		size: number;
		/** MIME type, used for the icon and kind label when the name has no extension. */
		type?: string;
		/** Upload progress from 0 to 100. Success always shows 100. Default: 0 */
		progress?: number;
		/** Upload state; sets the status icon, progress bar and retry button. Default: "queued" */
		status?: FileUploadStatus;
		/** Message shown after the size when the status is `error`. */
		error?: string;
		/** The picked File, kept for your upload code; the component does not read it. */
		file?: File;
	};

	export type FileUploadClassNames = {
		/** The outer wrapper around the dropzone and queue. */
		root?: string;
		/** The drop area with the browse pill. */
		dropzone?: string;
		/** The list of file rows. */
		queue?: string;
		/** One file row. */
		item?: string;
		/** The round file icon at the start of a row. */
		leading?: string;
		/** The column with the name, meta line and progress bar. */
		content?: string;
		/** The file name text. */
		name?: string;
		/** The kind, size and error line under the name. */
		meta?: string;
		/** The progress bar track. */
		progress?: string;
		/** The retry and remove buttons. */
		action?: string;
	};

	export interface FileUploadProps {
		/** The file queue (`bind:value`). */
		value?: FileUploadItem[];
		/** The initial file queue when uncontrolled. */
		defaultValue?: FileUploadItem[];
		/** Called with the full queue when files are added, removed or retried. */
		onValueChange?: (items: FileUploadItem[]) => void;
		/** Called with the new items and their files after files are added. */
		onFilesAdded?: (items: FileUploadItem[], files: File[]) => void;
		/** Called with the item when its remove button is pressed. */
		onRemove?: (item: FileUploadItem) => void;
		/** Called with the item, reset to uploading, when its retry button is pressed. */
		onRetry?: (item: FileUploadItem) => void;
		/** File types the picker allows, as in the input `accept` attribute. */
		accept?: string;
		/** Allows picking or dropping more than 1 file at a time. Default: true */
		multiple?: boolean;
		/** Most files allowed in the queue. No limit when unset. */
		maxFiles?: number;
		/** Turns off the dropzone and file picker. Default: false */
		disabled?: boolean;
		/** Dropzone layout: a row, or a stacked and centered block. Default: "default" */
		variant?: FileUploadVariant;
		/** Heading inside the dropzone. Default: "Drop files here" */
		title?: string;
		/** Line under the dropzone heading. Default: "Add files to the upload queue" */
		description?: string;
		/** Text on the browse pill. Default: "Browse" */
		browseLabel?: string;
		/** Override any built-in string. `{name}` fills the per-file labels; `{count}` and `{max}` fill `limitDescription`. */
		labels?: Partial<FileUploadMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each part: root, dropzone, queue, item and its inner parts. */
		classNames?: FileUploadClassNames;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const fileUploadMessages = {
		title: 'Drop files here',
		description: 'Add files to the upload queue',
		browse: 'Browse',
		input: 'Upload files',
		limitTitle: 'Upload limit reached',
		limitDescription: '{count} of {max} files added',
		queued: 'Queued',
		uploading: 'Uploading',
		success: 'Uploaded',
		error: 'Failed',
		retry: 'Retry {name}',
		remove: 'Remove {name}',
		progress: '{name} upload progress'
	};

	export type FileUploadMessages = typeof fileUploadMessages;

	export function createFileUploadItem(file: File, index = 0): FileUploadItem {
		return {
			id: `${Date.now()}-${index}-${file.name}`,
			name: file.name,
			size: file.size,
			type: file.type,
			progress: 0,
			status: 'uploading',
			file
		};
	}

	const STATUS_TONE: Record<FileUploadStatus, string> = {
		queued: 'text-muted-foreground',
		uploading: 'text-foreground',
		success: 'text-emerald-600 dark:text-emerald-400',
		error: 'text-destructive'
	};

	function clampProgress(value: number | undefined, status: FileUploadStatus) {
		if (status === 'success') return 100;
		if (value === undefined || Number.isNaN(value)) return 0;
		return Math.max(0, Math.min(100, value));
	}

	const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

	/** `locale` localizes digits and unit names; without it the English `KB`/`MB` form stays. */
	function formatBytes(bytes: number, locale?: string) {
		const positive = Number.isFinite(bytes) && bytes > 0;
		const exponent = positive
			? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), UNITS.length - 1)
			: 0;
		const value = positive ? bytes / 1024 ** exponent : 0;
		const digits = value >= 10 || exponent === 0 ? 0 : 1;

		if (!locale) {
			return `${value.toFixed(digits)} ${['B', 'KB', 'MB', 'GB', 'TB'][exponent]}`;
		}
		return new Intl.NumberFormat(locale, {
			style: 'unit',
			unit: UNITS[exponent],
			minimumFractionDigits: digits,
			maximumFractionDigits: digits
		}).format(value);
	}

	function fileKind(item: FileUploadItem) {
		const extension = item.name.includes('.') ? item.name.split('.').pop() : undefined;

		if (extension) return extension.toUpperCase();
		if (item.type) return item.type.split('/').pop()?.toUpperCase();
		return 'FILE';
	}
</script>

<script lang="ts">
	import {
		AlertCircle,
		CheckCircle2,
		FileArchive,
		FileAudio,
		FileCode2,
		File as FileIcon,
		FileImage,
		FileSpreadsheet,
		FileText,
		FileVideo,
		Loader2,
		RotateCcw,
		UploadCloud,
		X
	} from 'lucide-svelte';
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';

	function getFileIcon(item: FileUploadItem) {
		const extension = item.name.includes('.')
			? item.name.split('.').pop()?.toLowerCase()
			: undefined;
		const type = item.type ?? '';

		if (type.startsWith('image/')) return FileImage;
		if (type.startsWith('video/')) return FileVideo;
		if (type.startsWith('audio/')) return FileAudio;
		if (
			type.includes('zip') ||
			type.includes('compressed') ||
			['zip', 'rar', '7z', 'tar', 'gz'].includes(extension ?? '')
		) {
			return FileArchive;
		}
		if (
			type.includes('spreadsheet') ||
			type.includes('excel') ||
			['csv', 'xls', 'xlsx'].includes(extension ?? '')
		) {
			return FileSpreadsheet;
		}
		if (
			type.includes('pdf') ||
			type.startsWith('text/') ||
			['pdf', 'doc', 'docx', 'md', 'txt'].includes(extension ?? '')
		) {
			return FileText;
		}
		if (
			[
				'css',
				'html',
				'js',
				'jsx',
				'json',
				'mdx',
				'ts',
				'tsx',
				'xml',
				'yaml',
				'yml'
			].includes(extension ?? '')
		) {
			return FileCode2;
		}

		return FileIcon;
	}

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		onFilesAdded,
		onRemove,
		onRetry,
		accept,
		multiple = true,
		maxFiles,
		disabled = false,
		variant = 'default',
		title,
		description,
		browseLabel,
		labels,
		class: className,
		classNames
	}: FileUploadProps = $props();

	const t = useMessages('fileUpload', fileUploadMessages, () => labels);
	const { locale } = useLocale();
	const reduce = useReducedMotion();
	const inputId = untrack(() => `beui-upload-${Math.random().toString(36).slice(2, 10)}`);
	let inputEl = $state<HTMLInputElement | null>(null);
	let dragDepth = 0;

	let internalItems = $state<FileUploadItem[]>(untrack(() => defaultValue ?? []));
	const items = $derived(valueProp === undefined ? internalItems : valueProp);
	function commit(next: FileUploadItem[]) {
		if (valueProp === undefined) internalItems = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	let dragging = $state(false);

	function addFiles(incomingFiles: File[]) {
		if (disabled || incomingFiles.length === 0) return;

		const remainingSlots =
			maxFiles === undefined ? incomingFiles.length : maxFiles - items.length;
		if (remainingSlots <= 0) return;

		const files = incomingFiles.slice(
			0,
			multiple ? remainingSlots : Math.min(1, remainingSlots)
		);
		const added = files.map((file, index) => createFileUploadItem(file, index));

		if (added.length === 0) return;

		commit([...items, ...added]);
		onFilesAdded?.(added, files);
	}

	function removeItem(item: FileUploadItem) {
		commit(items.filter((entry) => entry.id !== item.id));
		onRemove?.(item);
	}

	function retryItem(item: FileUploadItem) {
		const retryingItem: FileUploadItem = {
			...item,
			error: undefined,
			progress: 0,
			status: 'uploading'
		};

		commit(items.map((entry) => (entry.id === item.id ? retryingItem : entry)));
		onRetry?.(retryingItem);
	}

	function resetDrag() {
		dragDepth = 0;
		dragging = false;
	}

	const maxReached = $derived(maxFiles !== undefined && items.length >= maxFiles);
	const centered = $derived(variant === 'centered');

	// Dropzone icon lift while dragging over it.
	const dragLift = new Tween(0, { duration: 160, easing: easeOut });
	$effect(() => {
		dragLift.set(dragging && !reduce.current ? -2 : 0, {
			duration: reduce.current ? 0 : 160,
			easing: easeOut
		});
	});

	function rowInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 220,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * 8}px);`
		};
	}
	function rowOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 220,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * -6}px);`
		};
	}

	function statusSwapIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 160,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * 4}px);`
		};
	}
	function statusSwapOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 160,
			easing: easeOut,
			css: (tt: number) => {
				const p = 1 - tt;
				return params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${p * -4}px);`;
			}
		};
	}

	// Progress fills: one tween per queue row.
	const progressTweens = new Map<string, Tween<number>>();
	function progressTween(id: string): Tween<number> {
		let tween = progressTweens.get(id);
		if (!tween) {
			tween = new Tween(0, { duration: 280, easing: easeOut });
			progressTweens.set(id, tween);
		}
		return tween;
	}
	$effect(() => {
		const isReduce = reduce.current;
		for (const item of items) {
			const itemStatus = item.status ?? 'queued';
			const ratio = clampProgress(item.progress, itemStatus) / 100;
			progressTween(item.id).set(ratio, {
				duration: isReduce ? 0 : 280,
				easing: easeOut
			});
		}
	});
</script>

{#snippet statusIcon(itemStatus: FileUploadStatus)}
	{#key itemStatus}
		<span
			in:statusSwapIn={{ reduce: reduce.current }}
			out:statusSwapOut={{ reduce: reduce.current }}
			class={cn('grid h-6 w-6 place-items-center', STATUS_TONE[itemStatus])}
		>
			{#if itemStatus === 'success'}
				<CheckCircle2 class="h-4 w-4" />
			{:else if itemStatus === 'error'}
				<AlertCircle class="h-4 w-4" />
			{:else if itemStatus === 'uploading'}
				<Loader2 class={cn('h-4 w-4', reduce.current ? 'animate-none' : 'animate-spin')} />
			{:else}
				<FileIcon class="h-4 w-4" />
			{/if}
			<span class="sr-only">{t(itemStatus)}</span>
		</span>
	{/key}
{/snippet}

<div class={cn('w-full space-y-3', className, classNames?.root)}>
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
			'group relative flex w-full overflow-hidden rounded-2xl border border-dashed border-border bg-background outline-none',
			'transition-[border-color,transform] duration-200 active:scale-[0.99]',
			'hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'data-[dragging=true]:border-foreground',
			'disabled:pointer-events-none disabled:opacity-55',
			centered
				? 'min-h-56 flex-col items-center justify-center gap-3 p-7 text-center'
				: 'items-center gap-4 p-5 text-left',
			classNames?.dropzone
		)}
	>
		<span
			aria-hidden="true"
			class={cn(
				'grid shrink-0 place-items-center bg-muted text-foreground',
				centered ? 'h-16 w-16 rounded-full border border-border' : 'h-14 w-14 rounded-full'
			)}
			style="transform: translateY({dragLift.current}px);"
		>
			<UploadCloud class={centered ? 'h-7 w-7' : 'h-6 w-6'} />
		</span>

		<span class={cn('min-w-0', centered ? 'max-w-xs' : 'flex-1')}>
			<span
				class={cn('block font-medium text-foreground', centered ? 'text-base' : 'text-sm')}
			>
				{maxReached ? t('limitTitle') : (title ?? t('title'))}
			</span>
			<span
				class={cn(
					'block text-xs text-muted-foreground',
					centered ? 'mt-1 leading-5' : 'mt-0.5'
				)}
			>
				{maxReached
					? t('limitDescription', { count: items.length, max: maxFiles ?? 0 })
					: (description ?? t('description'))}
			</span>
		</span>

		<span
			class={cn(
				'shrink-0 rounded-full border border-border text-xs font-medium text-foreground transition-colors duration-150 group-hover:bg-muted',
				centered ? 'mt-1 px-4 py-2' : 'px-3.5 py-2'
			)}
		>
			{browseLabel ?? t('browse')}
		</span>
	</button>

	<ul class={cn('space-y-2', classNames?.queue)}>
		{#each items as item (item.id)}
			{@const itemStatus = item.status ?? 'queued'}
			{@const progress = clampProgress(item.progress, itemStatus)}
			{@const showProgress = itemStatus === 'uploading' || itemStatus === 'success'}
			{@const LeadingIcon = getFileIcon(item)}
			{#snippet retryTip()}{t('retry', { name: item.name })}{/snippet}
			{#snippet removeTip()}{t('remove', { name: item.name })}{/snippet}
			<li
				in:rowInOut={{ reduce: reduce.current }}
				out:rowOut={{ reduce: reduce.current }}
				class={cn(
					'relative overflow-hidden rounded-2xl border border-border bg-background p-3',
					classNames?.item
				)}
			>
				<div class="flex items-center gap-3">
					<div
						class={cn(
							'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground',
							classNames?.leading
						)}
					>
						<LeadingIcon class="h-5 w-5" />
					</div>

					<div class={cn('min-w-0 flex-1', classNames?.content)}>
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<p class={cn('truncate text-sm font-medium text-foreground', classNames?.name)}>
									{item.name}
								</p>
								<p class={cn('mt-0.5 text-xs text-muted-foreground', classNames?.meta)}>
									{fileKind(item)} · {formatBytes(item.size, locale)}
									{itemStatus === 'error' && item.error ? ` · ${item.error}` : ''}
								</p>
							</div>

							<div class="flex shrink-0 items-center gap-1">
								{@render statusIcon(itemStatus)}
								{#if itemStatus === 'error'}
									<Tooltip content={retryTip} side="top">
										<button
											type="button"
											onclick={() => retryItem(item)}
											aria-label={t('retry', { name: item.name })}
											class={cn(
												'grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition-[background-color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-95',
												classNames?.action
											)}
										>
											<RotateCcw class="h-3.5 w-3.5" />
										</button>
									</Tooltip>
								{/if}
								<Tooltip content={removeTip} side="top">
									<button
										type="button"
										onclick={() => removeItem(item)}
										aria-label={t('remove', { name: item.name })}
										class={cn(
											'grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition-[background-color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-95',
											classNames?.action
										)}
									>
										<X class="h-3.5 w-3.5" />
									</button>
								</Tooltip>
							</div>
						</div>

						{#if showProgress}
							<div
								role="progressbar"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={Math.round(progress)}
								aria-label={t('progress', { name: item.name })}
								class={cn('mt-3 h-1.5 overflow-hidden rounded-full bg-muted', classNames?.progress)}
							>
								<div
									class={cn(
										'h-full origin-left rounded-full',
										itemStatus === 'success' ? 'bg-success' : 'bg-primary'
									)}
									style="transform: scaleX({progressTween(item.id).current});"
								></div>
							</div>
						{/if}
					</div>
				</div>
			</li>
		{/each}
	</ul>
</div>
