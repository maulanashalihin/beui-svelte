<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../../easing';
	import type { AgentActivityTranslate } from './messages';
	import type {
		AgentActivityItem,
		AgentActivitySearch,
		AgentActivityStep,
		AgentActivityText,
		AgentActivityTool,
		AgentActivityTrace,
		AgentSearchResult
	} from './types';

	export interface ActivityRowProps {
		/** The activity entry to render. */
		item: AgentActivityItem;
		/** Message translator for the row's built-in strings. */
		t: AgentActivityTranslate;
	}

	const KNOWN_ACTIONS = ['read', 'edit', 'write', 'run'] as const;

	type NodeContent = string | Snippet | undefined;

	function rowIn(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 6}px);`
		};
	}

	function rowOut(_node: Element, params: { reduce: boolean }) {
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
	import {
		Brain,
		Check,
		Circle,
		FileText,
		Globe2,
		Image,
		MessageSquare,
		PencilLine,
		Search,
		SquareTerminal,
		Wrench
	} from 'lucide-svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import IconSwap from '../icon-swap.svelte';

	let { item, t }: ActivityRowProps = $props();

	const reduce = useReducedMotion();
</script>

{#snippet nodeText(value: NodeContent)}
	{#if typeof value === 'string'}
		{value}
	{:else if value}
		{@render value()}
	{/if}
{/snippet}

{#snippet stepRow(step: AgentActivityStep)}
	{@const stepState = step.status ?? 'complete'}
	<div class="flex min-h-7 items-start gap-2.5 rounded-md px-1.5 py-1">
		<!-- The marker morphs as the step moves on: a finished step's dot
		     blurs into its check rather than snapping. -->
		<span
			aria-hidden="true"
			class="relative mt-0.5 grid size-4 shrink-0 place-items-center text-muted-foreground/70"
		>
			<IconSwap id={stepState}>
				{#if stepState === 'complete'}
					<Check class="size-4" strokeWidth={1.8} />
				{:else if stepState === 'active'}
					<span class="relative grid size-3 place-items-center">
						<span
							class={cn(
								'absolute inset-0 rounded-full bg-foreground/10',
								!reduce.current && 'beui-step-pulse'
							)}
						></span>
						<span class="size-1.5 rounded-full bg-foreground/60"></span>
					</span>
				{:else}
					<Circle class="size-3" strokeWidth={1.5} />
				{/if}
			</IconSwap>
		</span>
		<span
			class={cn(
				'min-w-0 flex-1 leading-5',
				stepState === 'pending' ? 'text-muted-foreground/55' : 'text-foreground/90'
			)}
		>
			{@render nodeText(step.label)}
		</span>
		{#if step.meta}
			<span class="shrink-0 leading-5 text-muted-foreground/55">
				{@render nodeText(step.meta)}
			</span>
		{/if}
	</div>
{/snippet}

{#snippet textRow(text: AgentActivityText)}
	<div class="rounded-md px-1.5 py-1 leading-5 text-muted-foreground">
		{@render nodeText(text.content)}
	</div>
{/snippet}

{#snippet searchResultContent(result: AgentSearchResult)}
		<span
			aria-hidden="true"
			class="grid size-5 shrink-0 place-items-center text-muted-foreground"
		>
			{#if result.icon}
				{@render result.icon()}
			{:else}
				<Globe2 class="size-3" strokeWidth={2} />
			{/if}
		</span>
		<span class="min-w-0 truncate font-medium text-foreground/90">
			{@render nodeText(result.title)}
		</span>
		{#if result.domain}
			<span class="min-w-0 truncate text-muted-foreground/55">
				{@render nodeText(result.domain)}
			</span>
		{/if}
{/snippet}

{#snippet searchResultRow(result: AgentSearchResult)}
	{@const resultClass = cn(
		'flex min-h-7 items-center gap-2 rounded-md px-1.5 py-1 text-left outline-none transition-colors',
		result.url && 'hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring'
	)}
	{#if result.url}
		<a href={result.url} class={resultClass}>{@render searchResultContent(result)}</a>
	{:else}
		<div class={resultClass}>{@render searchResultContent(result)}</div>
	{/if}
{/snippet}

{#snippet searchRow(search: AgentActivitySearch)}
	<div class="space-y-0.5">
		<div class="flex min-h-7 items-center gap-2.5 rounded-md px-1.5 py-1 text-muted-foreground">
			<Search aria-hidden="true" class="size-4 shrink-0" strokeWidth={1.7} />
			<span class="min-w-0 truncate">{@render nodeText(search.query)}</span>
		</div>
		{#if search.results?.length}
			<div class="space-y-0.5 pl-4">
				{#each search.results as result (result.id)}
					<div in:rowIn={{ reduce: reduce.current }} out:rowOut={{ reduce: reduce.current }}>
						{@render searchResultRow(result)}
					</div>
				{/each}
			</div>
		{/if}
		{#if search.moreCount}
			<div
				in:rowIn={{ reduce: reduce.current }}
				class="px-1.5 py-1 pl-8 text-muted-foreground/55"
			>
				{t('moreResults', { count: search.moreCount })}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet actionIcon(action: string)}
	{#if action === 'read'}
		<FileText class="size-4" />
	{:else if action === 'edit' || action === 'write'}
		<PencilLine class="size-4" />
	{:else if action === 'run'}
		<SquareTerminal class="size-4" />
	{:else}
		<Wrench class="size-4" />
	{/if}
{/snippet}

{#snippet toolRow(tool: AgentActivityTool)}
	{@const known = KNOWN_ACTIONS.find((action) => action === tool.action)}
	{@const actionLabel = known
		? t(known)
		: tool.action.charAt(0).toUpperCase() + tool.action.slice(1)}
	<div class="flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1.5 py-0.5 leading-5">
		<span
			aria-hidden="true"
			class="grid size-4 shrink-0 place-items-center text-muted-foreground/70"
		>
			{@render actionIcon(tool.action)}
		</span>
		<span class="shrink-0 font-medium text-foreground/90">{actionLabel}</span>
		<span
			class="min-w-0 flex-1 truncate rounded-full bg-muted/80 px-2.5 py-1 font-mono text-xs text-muted-foreground/70"
		>
			{@render nodeText(tool.target)}
		</span>
		{#if typeof tool.additions === 'number' || typeof tool.deletions === 'number'}
			<span class="flex shrink-0 items-center gap-2 font-mono tabular-nums">
				{#if typeof tool.additions === 'number'}
					<span class="text-emerald-500">+{tool.additions}</span>
				{/if}
				{#if typeof tool.deletions === 'number'}
					<span class="text-rose-500">−{tool.deletions}</span>
				{/if}
			</span>
		{/if}
	</div>
{/snippet}

{#snippet traceIcon(kind: AgentActivityTrace['kind'])}
	{#if kind === 'thinking'}
		<Brain class="size-4" />
	{:else if kind === 'message'}
		<MessageSquare class="size-4" />
	{:else if kind === 'write'}
		<PencilLine class="size-4" />
	{:else if kind === 'run'}
		<SquareTerminal class="size-4" />
	{:else if kind === 'read'}
		<Image class="size-4" />
	{:else}
		<Wrench class="size-4" />
	{/if}
{/snippet}

{#snippet traceRow(trace: AgentActivityTrace)}
	<div class="grid min-h-8 grid-cols-[1rem_auto_minmax(0,1fr)] items-center gap-2.5 rounded-md px-1.5 py-0.5">
		<span aria-hidden="true" class="grid size-4 place-items-center text-muted-foreground/70">
			{#if trace.icon}
				{@render trace.icon()}
			{:else}
				{@render traceIcon(trace.kind)}
			{/if}
		</span>
		<span class="font-medium text-foreground/90">{@render nodeText(trace.label)}</span>
		{#if trace.detail}
			<span
				class="min-w-0 truncate rounded-full bg-muted/80 px-2.5 py-1 font-mono text-xs text-muted-foreground/70"
			>
				{@render nodeText(trace.detail)}
			</span>
		{:else}
			<span></span>
		{/if}
	</div>
{/snippet}

{#if item.type === 'text'}
	{@render textRow(item)}
{:else if item.type === 'search'}
	{@render searchRow(item)}
{:else if item.type === 'tool'}
	{@render toolRow(item)}
{:else if item.type === 'trace'}
	{@render traceRow(item)}
{:else}
	{@render stepRow(item)}
{/if}

<style>
	.beui-step-pulse {
		animation: beui-step-pulse 1.5s ease-in-out infinite;
	}
	@keyframes beui-step-pulse {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 0.8;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.beui-step-pulse {
			animation: none;
		}
	}
</style>
