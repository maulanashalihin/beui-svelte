<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { AnimatedToast, ToastClassNames, ToastStatus } from './types.svelte';

	export interface ToastBodyProps {
		/** The toast to render. */
		toast: AnimatedToast;
		/** The one-line pill: icon, title and a count of the others. Default false. */
		compact?: boolean;
		/** How many other toasts are waiting, shown as +N. Default 0. */
		others?: number;
		/** Called with the toast id when its close button is pressed. */
		onDismiss?: (id: string) => void;
		/** Accessible name for the close button. */
		dismissLabel: string;
		/** Screen-reader text for the +N count. */
		moreLabel: string;
		/** Classes for each inner part, keyed by slot. */
		classNames?: ToastClassNames;
		/** Icons per status, used in place of the built-in ones. */
		icons?: Partial<Record<ToastStatus, Snippet>>;
		/** Renders a toast's whole body in place of the built-in layout. */
		renderToast?: Snippet<[AnimatedToast]>;
		/** Whether the user prefers reduced motion. */
		reduce: boolean;
	}

	// A status change (loading to success) morphs the icon and text in place:
	// rises and unblurs in, drops and blurs out (240ms, EASE_OUT).
	function swapTransition(
		_node: Element,
		params: { reduce: boolean; entering: boolean }
	): { duration: number; delay: number; css: (t: number) => string } {
		const fromY = params.entering ? 6 : -6;
		return {
			duration: params.reduce ? 120 : 240,
			delay: 0,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * fromY}px); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { AlertCircle, Bell, Check, Info, LoaderCircle, X } from 'lucide-svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import { cn } from '../../../utils';

	let {
		toast,
		compact = false,
		others = 0,
		onDismiss,
		dismissLabel,
		moreLabel,
		classNames,
		icons,
		renderToast,
		reduce
	}: ToastBodyProps = $props();

	const STATUS_ICON: Record<ToastStatus, typeof Bell> = {
		neutral: Bell,
		info: Info,
		loading: LoaderCircle,
		success: Check,
		error: AlertCircle
	};

	// The chip stays neutral; only the icon carries the status colour.
	const STATUS_COLOR: Record<ToastStatus, string> = {
		neutral: 'text-muted-foreground',
		info: 'text-primary',
		loading: 'text-primary',
		success: 'text-emerald-600 dark:text-emerald-400',
		error: 'text-destructive'
	};

	const status = $derived(toast.status ?? 'neutral');
	const StatusIcon = $derived(STATUS_ICON[status]);
	const canDismiss = $derived(toast.dismissible !== false && Boolean(onDismiss));
	const details = $derived(!compact && Boolean(toast.description || toast.action));
	const titleKey = $derived(
		typeof toast.title === 'string' ? `${status}-${toast.title}` : status
	);
	const descriptionKey = $derived(
		typeof toast.description === 'string' ? `${status}-${toast.description}` : status
	);
</script>

{#snippet swap(id: string, className: string, children: Snippet)}
	<span class="grid [&>*]:[grid-area:1/1]">
		{#key id}
			<span
				class={cn('block min-w-0', className)}
				in:swapTransition={{ reduce, entering: true }}
				out:swapTransition={{ reduce, entering: false }}
			>
				{@render children()}
			</span>
		{/key}
	</span>
{/snippet}

{#snippet statusIcon()}
	<span class={cn('flex', status === 'loading' && 'animate-spin')}>
		{#if icons?.[status]}
			{@render icons[status]()}
		{:else if toast.icon}
			{@render toast.icon()}
		{:else}
			<StatusIcon class="h-3.5 w-3.5" />
		{/if}
	</span>
{/snippet}

{#snippet countBadge()}
	{#if others > 0}
		<span
			class="inline-flex h-5 shrink-0 items-center rounded-full bg-foreground/[0.06] px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground"
		>
			<span aria-hidden="true">+{others}</span>
			<span class="sr-only">{moreLabel}</span>
		</span>
	{/if}
{/snippet}

{#snippet dismissTip()}
	{dismissLabel}
{/snippet}

{#snippet chipSnippet()}
	<span
		class={cn(
			// A foreground tint, not bg-muted: muted is the card colour in dark mode.
			'relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06]',
			STATUS_COLOR[status],
			details && 'mt-0.5',
			classNames?.iconWrap
		)}
	>
		<!-- A flex box, not a block: a block lines the icon up on the text
		     baseline, which leaves it off centre in the chip. -->
		{@render swap(status, 'flex items-center justify-center', statusIcon)}
	</span>
{/snippet}

{#snippet titleNode()}
	{#if typeof toast.title === 'string'}{toast.title}{:else}{@render toast.title()}{/if}
{/snippet}

{#snippet descriptionNode()}
	{#if typeof toast.description === 'string'}{toast.description}{:else if toast.description}{@render toast.description()}{/if}
{/snippet}

{#if renderToast}
	{@render renderToast(toast)}
{:else}

	{#if compact}
		<div class="flex min-h-10 items-center gap-2 py-1.5 pr-3 pl-1.5">
			{@render chipSnippet()}
			<span
				class={cn(
					'relative min-w-0 max-w-[15rem] text-sm leading-5 font-medium text-foreground',
					classNames?.title
				)}
			>
				<!-- The clamp sits on the block that holds the text: set on the outer
				     span, it would clip the block child with no ellipsis. Two lines,
				     like the description; break-words keeps a long key inside. -->
				{@render swap(titleKey, 'line-clamp-2 min-w-0 break-words', titleNode)}
			</span>
			{@render countBadge()}
		</div>
	{:else}
		<div class={cn('flex gap-3 p-3', details ? 'items-start' : 'items-center')}>
			{@render chipSnippet()}
			<div class={cn('relative min-w-0 flex-1', classNames?.content)}>
				<!-- The count rides the title line, so the description keeps the full
				     width and wraps the same whether the island is open or not. -->
				<!-- Top-aligned so the count stays on the first line of a two-line title. -->
				<div class="relative flex min-w-0 items-start gap-1.5">
					{@render swap(
						titleKey,
						cn('line-clamp-2 break-words text-sm font-medium leading-5 text-foreground', classNames?.title),
						titleNode
					)}
					{@render countBadge()}
				</div>
				{#if toast.description}
					<div class="relative">
						{@render swap(
							descriptionKey,
							cn(
								'mt-0.5 block line-clamp-2 text-xs leading-4 text-muted-foreground',
								classNames?.description
							),
							descriptionNode
						)}
					</div>
				{/if}
				{#if toast.action}
					<button
						type="button"
						onclick={() => toast.action?.onClick(toast)}
						class={cn(
							'mt-2 inline-flex h-7 items-center rounded-full bg-foreground/[0.06] px-3 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.1]',
							classNames?.action
						)}
					>
						{#if typeof toast.action.label === 'string'}{toast.action.label}{:else}{@render toast.action.label()}{/if}
					</button>
				{/if}
			</div>
			{#if canDismiss}
				<Tooltip content={dismissTip} side="top">
					<button
						type="button"
						onclick={() => onDismiss?.(toast.id)}
						aria-label={dismissLabel}
						class={cn(
							'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground',
							classNames?.close
						)}
					>
						<X aria-hidden="true" class="h-3.5 w-3.5" />
					</button>
				</Tooltip>
			{/if}
		</div>
	{/if}
{/if}
