<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../../easing';

	export { agentActivityMessages } from './messages';
	export type { AgentActivityMessages, AgentActivityTranslate } from './messages';
	export type {
		AgentActivityContentType,
		AgentActivityItem,
		AgentActivityProps,
		AgentActivitySearch,
		AgentActivityStatus,
		AgentActivityStep,
		AgentActivityText,
		AgentActivityTool,
		AgentActivityTrace,
		AgentSearchResult,
		AgentStepStatus,
		AgentTraceKind
	} from './types';

	type NodeContent = string | Snippet | undefined;

	function itemIn(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 6}px);`
		};
	}

	function itemOut(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -3}px);`
		};
	}
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import AgentDisclosure from '../agent-disclosure.svelte';
	import ThinkingShimmer from '../loading-states/thinking-shimmer.svelte';
	import ActivityRow from './activity-row.svelte';
	import { agentActivityMessages as agentActivityDefaults } from './messages';
	import { useStatusOpen } from '../use-status-open.svelte';
	import type { AgentActivityTranslate } from './messages';
	import type {
		AgentActivityContentType,
		AgentActivityItem,
		AgentActivityProps
	} from './types';

	let {
		items,
		contentType: initialContentType,
		status = 'working',
		duration = 0,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		collapseOnComplete = true,
		activeLabel,
		summary: summaryProp,
		renderWorkingStatus,
		renderCompletedStatus,
		maxHeight = 208,
		labels,
		class: className,
		contentClass
	}: AgentActivityProps = $props();

	const reduce = useReducedMotion();
	const t: AgentActivityTranslate = useMessages(
		'agentActivity',
		agentActivityDefaults,
		() => labels
	);

	const baseId = untrack(() => `beui-agent-activity-${Math.random().toString(36).slice(2, 10)}`);
	const triggerId = `${baseId}-trigger`;
	const contentId = `${baseId}-content`;

	let contentEl = $state<HTMLDivElement | null>(null);
	let viewportEl = $state<HTMLDivElement | null>(null);
	let contentHeight = $state(0);

	// When the work completes, the panel stays open or folds as asked.
	const statusOpen = useStatusOpen({
		status: () => status,
		decide: (previous, next) =>
			previous === 'working' && next === 'complete' ? !collapseOnComplete : undefined,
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

	const working = $derived(status === 'working');
	const expanded = $derived(working || currentOpen);
	const contentType: AgentActivityContentType = $derived.by(() => {
		if (!items.length) return initialContentType ?? 'mixed';
		const first = items[0]?.type;
		return first && items.every((item) => item.type === first) ? first : 'mixed';
	});
	const cappedHeight = $derived(Math.min(contentHeight, Math.max(0, maxHeight)));
	const viewportHeight = $derived(working ? Math.max(0, maxHeight) : cappedHeight);
	const capped = $derived(contentHeight > maxHeight);
	const streamOffset = $derived(
		working ? Math.min(0, viewportHeight - contentHeight) : 0
	);

	function formatDuration(secs: number, translate: AgentActivityTranslate) {
		const seconds = Math.max(0, Math.round(secs));
		if (seconds < 60) return translate('seconds', { seconds });
		const minutes = Math.floor(seconds / 60);
		const remainder = seconds % 60;
		return remainder === 0
			? translate('minutes', { minutes })
			: translate('minutesSeconds', { minutes, seconds: remainder });
	}

	function getActiveLabel(
		type: AgentActivityContentType,
		translate: AgentActivityTranslate
	) {
		if (type === 'search') return translate('searching');
		if (type === 'tool') return translate('runningTools');
		if (type === 'trace') return translate('workingTrace');
		if (type === 'mixed') return translate('workingMixed');
		return translate('thinking');
	}

	function getSummaryText(
		type: AgentActivityContentType,
		list: AgentActivityItem[],
		secs: number,
		translate: AgentActivityTranslate
	): string {
		const count = list.length;
		if (type === 'step' || type === 'text') {
			return translate('thoughtFor', { duration: formatDuration(secs, translate) });
		}
		if (type === 'search') return translate('searched');
		if (type === 'tool') {
			return translate(count === 1 ? 'ranToolsOne' : 'ranToolsOther', { count });
		}
		if (type === 'trace') {
			const messages = list.filter(
				(item) =>
					item.type === 'trace' && (item.kind === 'thinking' || item.kind === 'message')
			).length;
			const tools = count - messages;
			return translate('traceSummary', {
				toolCalls: translate(tools === 1 ? 'toolCallsOne' : 'toolCallsOther', {
					count: tools
				}),
				messages: translate(messages === 1 ? 'messagesOne' : 'messagesOther', {
					count: messages
				})
			});
		}
		return translate(count === 1 ? 'completedStepsOne' : 'completedStepsOther', {
			count
		});
	}

	const liveLabel: string | Snippet = $derived(activeLabel ?? getActiveLabel(contentType, t));
	const completedSummaryText = $derived(getSummaryText(contentType, items, duration, t));
	// Raw template split so the duration keeps its tabular figures in the
	// built-in summary (a custom renderer gets the plain string instead).
	const summaryParts = $derived.by(() => {
		const [before, after = ''] = t('thoughtFor').split('{duration}');
		return { before, after, formatted: formatDuration(duration, t) };
	});

	const maskImage = $derived(
		capped
			? working
				? 'linear-gradient(to bottom, transparent, black 12px)'
				: 'linear-gradient(to bottom, transparent, black 12px, black calc(100% - 12px), transparent)'
			: undefined
	);

	$effect(() => {
		const node = contentEl;
		if (!node) return;
		const measure = () => (contentHeight = node.offsetHeight);
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	const streamY = new Tween(0);
	$effect(() => {
		void streamY.set(streamOffset, {
			duration: reduce.current ? 0 : 300,
			easing: easeOut
		});
	});

	function toggle() {
		const next = !currentOpen;
		setOpen(next);
		if (next) requestAnimationFrame(() => viewportEl?.scrollTo({ top: 0 }));
	}
</script>

{#snippet nodeText(value: NodeContent)}
	{#if typeof value === 'string'}
		{value}
	{:else if value}
		{@render value()}
	{/if}
{/snippet}

<div
	data-state={working ? 'working' : expanded ? 'open' : 'closed'}
	data-content={contentType}
	aria-busy={working}
	class={cn('w-full text-sm', className)}
>
	{#if working}
		<div
			id={triggerId}
			role="status"
			class="flex h-7 min-w-0 items-center text-muted-foreground"
		>
			{#if renderWorkingStatus}
				{@render renderWorkingStatus({ label: liveLabel, duration })}
			{:else}
				<ThinkingShimmer>{@render nodeText(liveLabel)}</ThinkingShimmer>
			{/if}
		</div>
	{:else}
		<button
			id={triggerId}
			type="button"
			aria-expanded={expanded}
			aria-controls={contentId}
			onclick={toggle}
			class="group flex h-7 min-w-0 items-center gap-1.5 rounded-full text-left font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
		>
			<span class="truncate">
				{#if renderCompletedStatus}
					{@render renderCompletedStatus({
						summary: completedSummaryText,
						duration
					})}
				{:else if summaryProp}
					{@render nodeText(summaryProp)}
				{:else if contentType === 'step' || contentType === 'text'}
					{summaryParts.before}<span class="tabular-nums">{summaryParts.formatted}</span>{summaryParts.after}
				{:else}
					{completedSummaryText}
				{/if}
			</span>
			<span
				aria-hidden="true"
				style="transform: rotate({expanded ? 180 : 0}deg); transition: {reduce.current ? 'none' : 'transform 220ms cubic-bezier(0.34, 1.3, 0.64, 1)'};"
				class="inline-flex shrink-0 text-muted-foreground/70 group-hover:text-foreground"
			>
				<ChevronDown class="size-3.5" />
			</span>
		</button>
	{/if}

	<AgentDisclosure
		id={contentId}
		role="region"
		aria-labelledby={triggerId}
		open={expanded}
		openHeight={viewportHeight}
	>
		<div
			bind:this={viewportEl}
			class={cn(
				'scrollbar-hide pr-1',
				capped && expanded && !working ? 'overflow-y-auto' : 'overflow-y-hidden'
			)}
			style="height: {viewportHeight}px;{maskImage
				? ` mask-image: ${maskImage}; -webkit-mask-image: ${maskImage};`
				: ''}"
		>
			<div
				bind:this={contentEl}
				role="list"
				style="transform: translateY({streamY.current}px);"
				class={cn('space-y-0.5 py-2', contentClass)}
			>
				{#each items as item (item.id)}
					<div
						role="listitem"
						in:itemIn={{ reduce: reduce.current }}
						out:itemOut={{ reduce: reduce.current }}
					>
						<ActivityRow {item} {t} />
					</div>
				{/each}
			</div>
		</div>
	</AgentDisclosure>
</div>
