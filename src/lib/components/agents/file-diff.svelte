<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { AgentCodeLanguage } from './agent-code';

	export type FileDiffStatus = 'streaming' | 'complete';
	export type FileDiffLineType = 'added' | 'removed' | 'context';

	export interface FileDiffLine {
		/** Stable key, so streamed lines keep their place. */
		id: string;
		/** Marks the line added (green, +), removed (red, −) or unchanged. Default: "context" */
		type?: FileDiffLineType;
		/** Line number in the old file, shown in the first gutter. Blank when not set. */
		oldLine?: number;
		/** Line number in the new file, shown in the second gutter. Blank when not set. */
		newLine?: number;
		/** The line's code, without the + or − marker. Syntax highlighted. */
		content: string;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const fileDiffMessages = {
		applying: 'Applying changes',
		applied: 'Changes applied',
		changes: 'File changes',
		copy: 'Copy diff',
		copied: 'Copied'
	};

	export type FileDiffMessages = typeof fileDiffMessages;

	export interface FileDiffProps {
		/** File name or path shown in the header. */
		file: string | Snippet;
		/** Diff lines, each added, removed or context, with optional line numbers. */
		lines: FileDiffLine[];
		/** "streaming" while lines arrive, "complete" once the edit lands. Default: "streaming" */
		status?: FileDiffStatus;
		/** Whether the diff is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the diff starts expanded when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the new state when the diff expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Fold the diff when status moves from streaming to complete. Default: true */
		collapseOnComplete?: boolean;
		/** Tallest the line viewport grows before it scrolls (px). Default: 220 */
		maxHeight?: number;
		/** Language used for syntax highlighting. Default: "typescript" */
		language?: AgentCodeLanguage;
		/** Text the copy button writes to the clipboard. Shows the button when set. */
		copyText?: string;
		/** Runs instead of the clipboard write when the copy button is pressed. */
		onCopy?: () => void | Promise<void>;
		/** Override any built-in string. */
		labels?: Partial<FileDiffMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	export type { AgentCodeLanguage };

	const DIFFSTAT_BLOCKS = 5;

	type NodeContent = string | Snippet | undefined;
</script>

<script lang="ts">
	import { Check, ChevronDown, Copy, FileCode2, LoaderCircle } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useCopy } from '../../hooks/use-copy.svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { formatNumber } from '../../i18n';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import AgentCodeLine from './agent-code-line.svelte';
	import { useAgentCodeTokens } from './agent-code';
	import AgentDisclosure from './agent-disclosure.svelte';
	import IconSwap from './icon-swap.svelte';
	import { useStatusOpen } from './use-status-open.svelte';

	let {
		file,
		lines,
		status = 'streaming',
		open: openProp = $bindable(),
		defaultOpen = true,
		onOpenChange,
		collapseOnComplete = true,
		maxHeight = 220,
		language = 'typescript',
		copyText,
		onCopy,
		labels,
		class: className
	}: FileDiffProps = $props();

	const t = useMessages('fileDiff', fileDiffMessages, () => labels);
	const reduce = useReducedMotion();
	const locale = useLocale();

	const baseId = untrack(() => `beui-file-diff-${Math.random().toString(36).slice(2, 10)}`);
	const triggerId = `${baseId}-trigger`;
	const contentId = `${baseId}-content`;

	let viewportEl = $state<HTMLDivElement | null>(null);

	const copiedState = useCopy(() => ({ text: copyText, onCopy }));

	// Opens when streaming starts; folds when it completes, if asked to.
	const statusOpen = useStatusOpen({
		status: () => status,
		decide: (previous, next) => {
			if (previous !== 'streaming' && next === 'streaming') return true;
			if (previous === 'streaming' && next === 'complete' && collapseOnComplete)
				return false;
			return undefined;
		},
		open: () => openProp,
		setOpenProp: (next) => {
			openProp = next;
		},
		defaultOpen: () => defaultOpen,
		onOpenChange: (next) => onOpenChange?.(next)
	});
	const currentOpen = $derived(statusOpen.current);

	function setOpen(next: boolean) {
		statusOpen.set(next);
	}

	const streaming = $derived(status === 'streaming');
	const additions = $derived(lines.filter((line) => line.type === 'added').length);
	const deletions = $derived(lines.filter((line) => line.type === 'removed').length);
	const canCopy = $derived(Boolean(copyText || onCopy));
	const code = $derived(lines.map((line) => line.content).join('\n'));

	// Highlight tokens for the joined code (always null in this port: no
	// highlighter is bundled, so lines show plain until tokens arrive).
	const tokenLines = $derived(useAgentCodeTokens(code, language));

	// Keep the stream pinned to the bottom while it arrives.
	$effect(() => {
		void lines;
		void status;
		void currentOpen;
		const viewport = viewportEl;
		if (!viewport || !currentOpen || !streaming) return;
		const frame = requestAnimationFrame(() => {
			if (viewport.scrollHeight <= viewport.clientHeight) return;
			if (typeof viewport.scrollTo === 'function') {
				viewport.scrollTo({
					top: viewport.scrollHeight,
					behavior: reduce.current ? 'auto' : 'smooth'
				});
			} else {
				viewport.scrollTop = viewport.scrollHeight;
			}
		});
		return () => cancelAnimationFrame(frame);
	});

	const copyScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	function pressCopy(down: boolean) {
		copyScale.target = down && !reduce.current ? 0.95 : 1;
	}

	function changeCount(value: number, type: 'added' | 'removed') {
		if (!value) return null;
		return `${type === 'added' ? '+' : '−'}${formatNumber(value, locale.locale)}`;
	}
</script>

{#snippet nodeText(value: NodeContent)}
	{#if typeof value === 'string'}
		{value}
	{:else if value}
		{@render value()}
	{/if}
{/snippet}

{#snippet copyTip()}
	{copiedState.copied ? t('copied') : t('copy')}
{/snippet}

<div data-state={status} aria-busy={streaming} class={cn('w-full text-sm', className)}>
	<button
		id={triggerId}
		type="button"
		aria-expanded={currentOpen}
		aria-controls={contentId}
		onclick={() => setOpen(!currentOpen)}
		class="group flex min-h-9 w-full items-center gap-2 rounded-full py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
	>
		<FileCode2 aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
		<span class="min-w-0 flex-1 truncate font-mono text-xs text-foreground/80">
			{@render nodeText(file)}
		</span>
		<span class="flex shrink-0 items-center gap-2">
			{#if additions}
				<span class="font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
					{changeCount(additions, 'added')}
				</span>
			{/if}
			{#if deletions}
				<span class="font-mono text-xs tabular-nums text-rose-600 dark:text-rose-400">
					{changeCount(deletions, 'removed')}
				</span>
			{/if}
			{#if additions + deletions}
				{@const total = additions + deletions}
				{@const addedBlocks = Math.round((additions / total) * DIFFSTAT_BLOCKS)}
				<span aria-hidden="true" class="flex shrink-0 gap-0.5">
					{#each Array.from({ length: DIFFSTAT_BLOCKS }, (_, i) => i) as block (block)}
						<span
							class={cn(
								'size-1.5 rounded-[2px] transition-colors duration-200',
								block < addedBlocks ? 'bg-emerald-500' : 'bg-rose-500'
							)}
						></span>
					{/each}
				</span>
			{/if}
		</span>
		<span class="grid size-4 shrink-0 place-items-center text-muted-foreground/60">
			<IconSwap id={streaming ? 'applying' : 'applied'}>
				{#if streaming}
					<LoaderCircle
						aria-label={t('applying')}
						class={cn('size-3.5', !reduce.current && 'animate-spin')}
					/>
				{:else}
					<Check aria-label={t('applied')} class="size-3.5" />
				{/if}
			</IconSwap>
		</span>
		<span
			aria-hidden="true"
			style="transform: rotate({currentOpen ? 180 : 0}deg); transition: {reduce.current ? 'none' : 'transform 220ms cubic-bezier(0.34, 1.3, 0.64, 1)'};"
			class="inline-block shrink-0 text-muted-foreground/45 transition-colors group-hover:text-muted-foreground"
		>
			<ChevronDown class="size-3.5" />
		</span>
	</button>

	<AgentDisclosure id={contentId} role="region" aria-labelledby={triggerId} open={currentOpen}>
		<div class="pl-6 pt-1.5">
			<div class="group/diff relative overflow-hidden rounded-xl bg-muted/80">
				<div
					bind:this={viewportEl}
					data-slot="file-diff-viewport"
					aria-live="polite"
					class="scrollbar-hide overflow-auto"
					style="max-height: {maxHeight}px;"
				>
					<div class="font-mono text-xs leading-5">
						<span class="sr-only">{t('changes')}</span>
						<!-- Lines that stream in fade in, opacity only: a moving line
						     fights the auto-scroll that follows the stream. A streamed line
						     waits for its syntax colours before it shows. -->
						{#each lines as line, index (line.id)}
							{@const type = line.type ?? 'context'}
							{@const ready = tokenLines === null || Boolean(tokenLines[index])}
							<div
								style="opacity: {ready ? 1 : 0}; transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);"
								class={cn(
									'grid grid-cols-[2.25rem_2.25rem_1rem_minmax(0,1fr)]',
									type === 'added' &&
										'bg-emerald-500/10 shadow-[inset_2px_0_0_var(--color-emerald-500)]',
									type === 'removed' &&
										'bg-rose-500/10 shadow-[inset_2px_0_0_var(--color-rose-500)]'
								)}
							>
								<span class="select-none pr-2 text-right tabular-nums text-muted-foreground/40">
									{line.oldLine}
								</span>
								<span class="select-none pr-2 text-right tabular-nums text-muted-foreground/40">
									{line.newLine}
								</span>
								<span
									class={cn(
										'select-none text-center text-muted-foreground/45',
										type === 'added' && 'text-emerald-600 dark:text-emerald-400',
										type === 'removed' && 'text-rose-600 dark:text-rose-400'
									)}
								>
									{type === 'added' ? '+' : type === 'removed' ? '−' : ''}
								</span>
								<AgentCodeLine
									code={line.content}
									tokens={tokenLines?.[index]}
									class="min-w-0 whitespace-pre px-1.5"
								/>
							</div>
						{/each}
					</div>
				</div>

				{#if canCopy}
					<!-- Floats in the corner instead of taking a row of its own. -->
					<div
						class={cn(
							'absolute top-1.5 right-1.5 transition-opacity duration-150 group-focus-within/diff:opacity-100 group-hover/diff:opacity-100 [@media(hover:none)]:opacity-100',
							copiedState.copied ? 'opacity-100' : 'opacity-0'
						)}
					>
						<Tooltip content={copyTip} side="top">
							<button
								type="button"
								aria-label={copiedState.copied ? t('copied') : t('copy')}
								style="transform: scale({copyScale.current});"
								onclick={() => void copiedState.copy()}
								onpointerdown={() => pressCopy(true)}
								onpointerup={() => pressCopy(false)}
								onpointerleave={() => pressCopy(false)}
								onpointercancel={() => pressCopy(false)}
								class="grid size-7 place-items-center rounded-full border border-border bg-background text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
							>
								<IconSwap id={copiedState.copied ? 'copied' : 'copy'}>
									{#if copiedState.copied}
										<Check class="size-3.5" />
									{:else}
										<Copy class="size-3.5" />
									{/if}
								</IconSwap>
							</button>
						</Tooltip>
					</div>
				{/if}
			</div>
		</div>
	</AgentDisclosure>
</div>
