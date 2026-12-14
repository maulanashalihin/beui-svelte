<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { CitationItem } from './citations.svelte';

	export type StreamingResponseStatus = 'streaming' | 'complete' | 'error';
	export type StreamingResponseFeedback = 'up' | 'down' | null;

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const streamingResponseMessages = {
		copy: 'Copy response',
		copied: 'Copied',
		retry: 'Retry response',
		helpful: 'Helpful',
		notHelpful: 'Not helpful',
		source: '{count} source',
		sources: '{count} sources'
	};

	export type StreamingResponseMessages = typeof streamingResponseMessages;

	export interface StreamingResponseProps {
		/** Rendered response content. Pass plain text or the output of a Markdown renderer. */
		children?: Snippet;
		/** Stream state; actions appear once it leaves "streaming". Default: "streaming" */
		status?: StreamingResponseStatus;
		/** Plain-text value copied by the built-in copy action. */
		copyText?: string;
		/** Overrides the built-in clipboard action. */
		onCopy?: () => void | Promise<void>;
		/** Called when the retry action is pressed. The action shows only when set. */
		onRetry?: () => void;
		/** Optional sources shown as a compact footer disclosure after streaming. */
		sources?: CitationItem[];
		/** Whether the sources list is expanded, for controlled use (`bind:sourcesOpen`). */
		sourcesOpen?: boolean;
		/** Whether the sources list starts expanded when uncontrolled. Default: false */
		defaultSourcesOpen?: boolean;
		/** Called with the next state when the sources list expands or collapses. */
		onSourcesOpenChange?: (open: boolean) => void;
		/** Prefix for source row ids that `Citation` markers link to. Generated when omitted. */
		sourceIdPrefix?: string;
		/** The thumbs up or down rating, for controlled use (`bind:feedback`). */
		feedback?: StreamingResponseFeedback;
		/** The initial rating when uncontrolled. Default: null */
		defaultFeedback?: StreamingResponseFeedback;
		/** Called with the new rating, or `null` when it is toggled off. */
		onFeedbackChange?: (feedback: StreamingResponseFeedback) => void;
		/** Set false when a surrounding conversation log announces streamed text. Default: true */
		announce?: boolean;
		/** Hides the built-in completion actions without changing response status. Default: true */
		showActions?: boolean;
		/** Override any built-in string. `{count}` fills `source` (one) and `sources` (many). */
		labels?: Partial<StreamingResponseMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto the wrapper around the response content. */
		contentClass?: string;
		/** Classes merged onto the row of completion actions. */
		actionsClass?: string;
	}

	const NO_SOURCES: CitationItem[] = [];
</script>

<script lang="ts">
	import { Check, ChevronDown, Copy, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import AgentActionButton from './agent-action-button.svelte';
	import AgentDisclosure from './agent-disclosure.svelte';
	import CitationList from './citation-list.svelte';
	import CitationStack from './citation-stack.svelte';
	import IconSwap from './icon-swap.svelte';
	import { SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useCopy } from '../../hooks/use-copy.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		status = 'streaming',
		copyText,
		onCopy,
		onRetry,
		sources = NO_SOURCES,
		sourcesOpen: sourcesOpenProp = $bindable(),
		defaultSourcesOpen = false,
		onSourcesOpenChange,
		sourceIdPrefix,
		feedback: feedbackProp = $bindable(),
		defaultFeedback = null,
		onFeedbackChange,
		announce = true,
		showActions = true,
		labels,
		class: className,
		contentClass,
		actionsClass
	}: StreamingResponseProps = $props();

	const t = useMessages('streamingResponse', streamingResponseMessages, () => labels);
	const reduce = useReducedMotion();

	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));
	const copyState = useCopy(() => ({ text: copyText, onCopy }));
	const copied = $derived(copyState.copied);

	let internalFeedback = $state<StreamingResponseFeedback>(untrack(() => defaultFeedback));
	let internalSourcesOpen = $state(untrack(() => defaultSourcesOpen));
	const currentFeedback = $derived(
		feedbackProp === undefined ? internalFeedback : feedbackProp
	);
	const currentSourcesOpen = $derived(
		sourcesOpenProp === undefined ? internalSourcesOpen : sourcesOpenProp
	);

	const streaming = $derived(status === 'streaming');
	const complete = $derived(status === 'complete');
	const canCopy = $derived(Boolean(copyText || onCopy));
	const hasSources = $derived(sources.length > 0);
	const shouldShowActions = $derived(
		showActions && !streaming && (canCopy || onRetry !== undefined || complete || hasSources)
	);
	const sourcesContentId = `${baseId}-sources`;
	const resolvedSourcePrefix = $derived(
		sourceIdPrefix ?? `response-source-${baseId}`
	);

	function setFeedback(next: Exclude<StreamingResponseFeedback, null>) {
		const value: StreamingResponseFeedback = currentFeedback === next ? null : next;
		if (feedbackProp === undefined) internalFeedback = value;
		else feedbackProp = value;
		onFeedbackChange?.(value);
	}

	function setSourcesOpen(next: boolean) {
		if (sourcesOpenProp === undefined) internalSourcesOpen = next;
		else sourcesOpenProp = next;
		onSourcesOpenChange?.(next);
	}

	// Actions fade/slide in once streaming completes, and out again if the
	// status returns to streaming (React's AnimatePresence, initial={false}).
	const actionsProgress = new Tween(
		untrack(() => (showActions && status !== 'streaming' ? 1 : 0)),
		{ duration: 220, easing: easeOut }
	);
	let actionsPresent = $state(untrack(() => shouldShowActions));
	$effect(() => {
		if (shouldShowActions) {
			actionsPresent = true;
			void actionsProgress.set(1, {
				duration: reduce.current ? 120 : 220,
				easing: easeOut
			});
			return;
		}
		if (!actionsPresent) return;
		void actionsProgress.set(0, { duration: 120, easing: easeOut });
		const timer = setTimeout(() => (actionsPresent = false), 120);
		return () => clearTimeout(timer);
	});

	const sourcesRotate = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		sourcesRotate.target = currentSourcesOpen ? 180 : 0;
		if (reduce.current)
			void sourcesRotate.set(currentSourcesOpen ? 180 : 0, { instant: true });
	});
</script>

{#snippet checkIcon()}
	<Check class="size-3.5" />
{/snippet}

{#snippet copyIcon()}
	<Copy class="size-3.5" />
{/snippet}

{#snippet thumbsUpIcon()}
	<ThumbsUp class={cn('size-3.5', currentFeedback === 'up' && 'fill-current')} />
{/snippet}

{#snippet thumbsDownIcon()}
	<ThumbsDown class={cn('size-3.5', currentFeedback === 'down' && 'fill-current')} />
{/snippet}

<div data-state={status} aria-busy={streaming} class={cn('w-full', className)}>
	<div
		aria-live={announce ? 'polite' : 'off'}
		class={cn(
			'text-sm leading-6 text-foreground/90 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_p+p]:mt-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border [&_pre]:bg-muted/45 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5',
			contentClass
		)}
	>
		{@render children?.()}
	</div>

	{#if actionsPresent}
		<div
			class="mt-3"
			style="opacity: {actionsProgress.current}; transform: translateY({reduce.current
				? 0
				: 4 * (1 - actionsProgress.current)}px);"
		>
			<div class={cn('flex items-center gap-0.5', actionsClass)}>
				{#if canCopy}
					<AgentActionButton
						label={copied ? t('copied') : t('copy')}
						onclick={() => void copyState.copy()}
					>
						<IconSwap id={copied ? 'copied' : 'copy'} icon={copied ? checkIcon : copyIcon} />
					</AgentActionButton>
				{/if}
				{#if onRetry}
					<AgentActionButton label={t('retry')} onclick={() => onRetry?.()}>
						<RotateCcw class="size-3.5" />
					</AgentActionButton>
				{/if}
				{#if complete}
					<AgentActionButton
						label={t('helpful')}
						active={currentFeedback === 'up'}
						onclick={() => setFeedback('up')}
					>
						<!-- A chosen rating fills in, so the choice reads at a glance. -->
						<IconSwap
							id={currentFeedback === 'up' ? 'up-on' : 'up'}
							icon={thumbsUpIcon}
						/>
					</AgentActionButton>
					<AgentActionButton
						label={t('notHelpful')}
						active={currentFeedback === 'down'}
						onclick={() => setFeedback('down')}
					>
						<IconSwap
							id={currentFeedback === 'down' ? 'down-on' : 'down'}
							icon={thumbsDownIcon}
						/>
					</AgentActionButton>
				{/if}
				{#if hasSources}
					<button
						type="button"
						aria-expanded={currentSourcesOpen}
						aria-controls={sourcesContentId}
						onclick={() => setSourcesOpen(!currentSourcesOpen)}
						class="group ml-1 inline-flex min-h-7 items-center gap-2 rounded-full px-1.5 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						<CitationStack citations={sources} />
						<span class="tabular-nums">
							{t(sources.length === 1 ? 'source' : 'sources', { count: sources.length })}
						</span>
						<span
							aria-hidden="true"
							class="text-muted-foreground/50 group-hover:text-muted-foreground"
							style="transform: rotate({sourcesRotate.current}deg);"
						>
							<ChevronDown class="size-3" />
						</span>
					</button>
				{/if}
			</div>

			{#if hasSources}
				<AgentDisclosure id={sourcesContentId} open={currentSourcesOpen}>
					<CitationList
						citations={sources}
						idPrefix={resolvedSourcePrefix}
						class="mt-2 rounded-2xl border border-border p-2"
					/>
				</AgentDisclosure>
			{/if}
		</div>
	{/if}
</div>
