<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { AgentCodeLanguage } from './agent-code';

	export const codeBlockMessages = {
		writing: 'Writing',
		ready: 'Ready',
		copy: 'Copy code',
		copied: 'Copied'
	};

	export type CodeBlockMessages = typeof codeBlockMessages;

	export type CodeBlockStatus = 'streaming' | 'complete';

	/** A node or plain text, as React's `ReactNode` was. Rendered via `nodeOrText`. */
	export type CodeBlockNode = string | Snippet;

	export interface CodeBlockProps {
		/** The source code to show. May grow while `status` is "streaming". */
		code: string;
		/** Language for syntax highlighting, also shown in the header. Default: "typescript" */
		language?: AgentCodeLanguage;
		/** File name shown in the header. */
		filename?: CodeBlockNode;
		/** "streaming" shows Writing and follows new lines, "complete" shows Ready. Default: "complete" */
		status?: CodeBlockStatus;
		/** Shows a line number gutter. Default: true */
		showLineNumbers?: boolean;
		/** 1-based line numbers to tint. */
		highlightLines?: number[];
		/** Height in px before the code scrolls. Default: 280 */
		maxHeight?: number;
		/** Wraps long lines instead of scrolling sideways. Default: false */
		wrap?: boolean;
		/** Shows the copy button. Default: true */
		copyable?: boolean;
		/** Runs in place of the clipboard write when copy is pressed. Shows the copy button. */
		onCopy?: () => void | Promise<void>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<CodeBlockMessages>;
	}

	/** One identity for the default, so the highlighted-line Set stays memoized. */
	const NO_LINES: number[] = [];
</script>

<script lang="ts">
	import { Check, Copy, FileCode2, LoaderCircle } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import ActionSwapRollText from '../motion/action-swap/action-swap-roll-text.svelte';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import AgentCodeLine from './agent-code-line.svelte';
	import IconSwap from './icon-swap.svelte';
	import { useAgentCodeTokens } from './agent-code';
	import { SPRING_PRESS } from '../../ease';
	import { useCopy } from '../../hooks/use-copy.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		code,
		language = 'typescript',
		filename,
		status = 'complete',
		showLineNumbers = true,
		highlightLines = NO_LINES,
		maxHeight = 280,
		wrap = false,
		copyable = true,
		onCopy,
		class: className,
		labels
	}: CodeBlockProps = $props();

	const t = useMessages('codeBlock', codeBlockMessages, () => labels);
	const reduce = useReducedMotion();

	let viewportEl = $state<HTMLDivElement | null>(null);
	const copyState = useCopy(() => ({ text: code, onCopy }));
	const copied = $derived(copyState.copied);
	const streaming = $derived(status === 'streaming');
	const tokens = $derived(useAgentCodeTokens(code, language));
	const highlighted = $derived(new Set(highlightLines));
	const lines = $derived.by(() => {
		let offset = 0;
		return code.split('\n').map((content) => {
			const line = { content, offset };
			offset += content.length + 1;
			return line;
		});
	});
	const showCopy = $derived(copyable || onCopy !== undefined);

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.95 : 1;
	});

	$effect(() => {
		void code;
		void streaming;
		const viewport = viewportEl;
		if (!viewport || !streaming) return;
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
</script>

{#snippet nodeOrText(node: CodeBlockNode | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet writingIcon()}
	<LoaderCircle class={cn('size-3', !reduce.current && 'animate-spin')} />
{/snippet}

{#snippet readyIcon()}
	<Check class="size-3" />
{/snippet}

{#snippet copyIcon()}
	<Copy class="size-3.5" />
{/snippet}

{#snippet copiedIcon()}
	<Check class="size-3.5" />
{/snippet}

{#snippet copyTip()}
	{copied ? t('copied') : t('copy')}
{/snippet}

<div
	data-state={status}
	aria-busy={streaming}
	class={cn('w-full overflow-hidden rounded-2xl bg-muted/80 text-sm', className)}
>
	<div class="flex h-10 items-center gap-2.5 px-3">
		<FileCode2 aria-hidden="true" class="size-3.5 shrink-0 text-muted-foreground/70" />
		{#if filename}
			<span class="min-w-0 truncate font-mono text-xs text-foreground/80">
				{@render nodeOrText(filename)}
			</span>
		{/if}
		<span class="text-[11px] font-medium tracking-wide text-muted-foreground/55 uppercase">
			{language}
		</span>
		<span
			class={cn(
				'ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-medium',
				streaming
					? 'text-blue-600 dark:text-blue-400'
					: 'text-emerald-600 dark:text-emerald-400'
			)}
		>
			<IconSwap
				id={streaming ? 'writing' : 'ready'}
				icon={streaming ? writingIcon : readyIcon}
			/>
			<ActionSwapRollText value={status} text={streaming ? t('writing') : t('ready')}>
				{streaming ? t('writing') : t('ready')}
			</ActionSwapRollText>
		</span>
		{#if showCopy}
			<Tooltip content={copyTip} side="top">
				<button
					type="button"
					aria-label={copied ? t('copied') : t('copy')}
					onclick={() => void copyState.copy()}
					onpointerdown={() => (pressed = true)}
					onpointerup={() => (pressed = false)}
					onpointerleave={() => (pressed = false)}
					onpointercancel={() => (pressed = false)}
					class="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-background/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					style="transform: scale({pressScale.current});"
				>
					<IconSwap id={copied ? 'copied' : 'copy'} icon={copied ? copiedIcon : copyIcon} />
				</button>
			</Tooltip>
		{/if}
	</div>

	<div
		bind:this={viewportEl}
		role={streaming ? 'log' : undefined}
		aria-live={streaming ? 'polite' : undefined}
		class="scrollbar-hide overflow-auto border-t border-foreground/[0.06] py-2"
		style="max-height: {maxHeight}px;"
	>
		<pre class="m-0 min-w-max font-mono text-xs leading-5 text-foreground/85">
			<code>
				{#each lines as line, index (line.offset)}
					{@const lineNumber = index + 1}
					<span
						class={cn(
							'grid min-h-5',
							showLineNumbers ? 'grid-cols-[2.75rem_minmax(0,1fr)]' : 'grid-cols-1',
							// Tint plus a 2px edge, like changed lines in File Diff:
							// a tint alone melts into the panel.
							highlighted.has(lineNumber) &&
								'bg-blue-500/10 shadow-[inset_2px_0_0_var(--color-blue-500)]'
						)}
					>
						{#if showLineNumbers}
							<span
								class="pr-3 text-right tabular-nums text-muted-foreground/35 select-none"
							>
								{lineNumber}
							</span>
						{/if}
						<AgentCodeLine
							code={line.content}
							tokens={tokens?.[index]}
							class={cn(
								'pr-4',
								showLineNumbers ? 'pl-1' : 'pl-4',
								wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
							)}
						/>
					</span>
				{/each}
			</code>
		</pre>
	</div>
</div>
