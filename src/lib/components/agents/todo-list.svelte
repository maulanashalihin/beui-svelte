<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	export type TodoItemStatus = 'pending' | 'in-progress' | 'completed' | 'cancelled';

	/** A node or plain text, as React's `ReactNode` was. Rendered via `nodeOrText`. */
	export type TodoNode = string | Snippet;

	export interface TodoItem {
		/** Unique key for the row. */
		id: string;
		/** Task text; struck through when completed. */
		title: TodoNode;
		/** Task state; sets the icon and text tone. Default: "pending" */
		status?: TodoItemStatus;
		/** Ring fill from 0 to 100 while in progress; unset spins a partial ring. */
		progress?: number;
		/** Muted text at the end of the row, such as a time or count. */
		detail?: TodoNode;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const todoListMessages = {
		title: 'To-dos',
		label: 'Agent task list',
		progress: '{completed} of {total} tasks completed',
		empty: 'No tasks yet',
		pending: 'Pending',
		inProgress: 'In progress',
		completed: 'Completed',
		cancelled: 'Cancelled'
	};

	export type TodoListMessages = typeof todoListMessages;

	const STATUS_MESSAGE = {
		pending: 'pending',
		'in-progress': 'inProgress',
		completed: 'completed',
		cancelled: 'cancelled'
	} as const satisfies Record<TodoItemStatus, keyof TodoListMessages>;

	export interface TodoListProps {
		/** The tasks, each with a status. */
		items: TodoItem[];
		/** Header text. Default: "To-dos" */
		title?: TodoNode;
		/** Whether the list is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the list starts expanded when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the new state when the list expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Collapses the list once every task is completed. Default: true */
		collapseOnComplete?: boolean;
		/** Height in px before the task list scrolls. Default: 248 */
		maxHeight?: number;
		/** Override any built-in string. `{completed}` and `{total}` fill `progress`. */
		labels?: Partial<TodoListMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function rowInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				`opacity: ${t}; transform: translateY(${params.reduce ? 0 : (1 - t) * 6}px);`
		};
	}

	function fadeInOut(_node: HTMLElement, params: { reduce: boolean; delay?: number }) {
		const ms = params.reduce ? 0 : 200;
		return {
			duration: ms,
			easing: easeOut,
			css: (t: number) => `opacity: ${t};`
		};
	}
</script>

<script lang="ts">
	import { ChevronDown, ListTodo } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import ActionSwapRollText from '../motion/action-swap/action-swap-roll-text.svelte';
	import ClipResizeFrame from './clip-resize-frame.svelte';
	import IconSwap from './icon-swap.svelte';
	import TodoStatusIcon from './todo-status-icon.svelte';
	import { SPRING_SWAP } from '../../ease';
	import { formatNumber } from '../../i18n';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { untrack } from 'svelte';
	import { useStatusOpen } from './use-status-open.svelte';
	import { cn } from '../../utils';

	let {
		items,
		title,
		open: openProp = $bindable(),
		defaultOpen = true,
		onOpenChange,
		collapseOnComplete = true,
		maxHeight = 248,
		labels,
		class: className
	}: TodoListProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('todoList', todoListMessages, () => labels);
	const { locale } = useLocale();

	const baseId = untrack(() => `beui-todo-${Math.random().toString(36).slice(2, 10)}`);
	const triggerId = `${baseId}-trigger`;
	const contentId = `${baseId}-content`;

	let viewportEl = $state<HTMLDivElement | null>(null);

	const completed = $derived(items.filter((item) => item.status === 'completed').length);
	const allComplete = $derived(items.length > 0 && completed === items.length);
	const itemCount = $derived(items.length);

	// Reopens when finished work gets a new item; folds once everything is
	// done, if asked to, including a list that mounts already complete.
	const statusOpen = useStatusOpen<boolean>({
		status: () => allComplete,
		initialStatus: () => false,
		open: () => openProp,
		setOpenProp: (next) => {
			openProp = next;
		},
		defaultOpen: () => defaultOpen,
		onOpenChange: (next) => onOpenChange?.(next),
		decide: (wasComplete, isComplete) => {
			if (wasComplete && !isComplete) return true;
			if (!wasComplete && isComplete && collapseOnComplete) return false;
			return undefined;
		}
	});
	const currentOpen = $derived(statusOpen.current);

	const rotate = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		rotate.target = currentOpen ? 180 : 0;
		if (reduce.current) void rotate.set(currentOpen ? 180 : 0, { instant: true });
	});

	// Check path draw for the header icon when the list completes.
	const headerCheck = new Tween(0, { duration: 240, easing: easeOut });
	$effect(() => {
		const complete = allComplete;
		void headerCheck.set(complete ? 1 : 0, {
			duration: reduce.current ? 0 : 240,
			easing: easeOut
		});
	});

	$effect(() => {
		void itemCount;
		const viewport = viewportEl;
		if (!viewport || itemCount === 0) return;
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

{#snippet nodeOrText(node: TodoNode | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet headerCompleteIcon()}
	<svg
		viewBox="0 0 24 24"
		class="size-5.5 overflow-visible text-emerald-500"
		aria-hidden="true"
	>
		<circle cx="12" cy="12" r="9" fill="currentColor" />
		<path
			d="M7.5 12.25 10.5 15.25 16.75 8.75"
			fill="none"
			stroke="white"
			stroke-width="2.25"
			stroke-linecap="round"
			stroke-linejoin="round"
			pathLength={1}
			stroke-dasharray="1"
			stroke-dashoffset={1 - headerCheck.current}
		/>
	</svg>
{/snippet}

{#snippet headerTodoIcon()}
	<span class="grid place-items-center text-muted-foreground">
		<ListTodo class="size-4" />
	</span>
{/snippet}

<!-- The card's bottom edge glides as the list folds or opens, instead of
     the old fold that snapped the edge up once it finished. -->
<ClipResizeFrame role="region" aria-label={t('label')} class={cn('w-full', className)}>
	<button
		id={triggerId}
		type="button"
		aria-expanded={currentOpen}
		aria-controls={contentId}
		onclick={() => statusOpen.set(!currentOpen)}
		class="group flex h-11 w-full items-center gap-2.5 rounded-2xl px-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
	>
		<span aria-hidden="true" class="relative grid size-6 shrink-0 place-items-center">
			<IconSwap
				id={allComplete ? 'complete' : 'todo'}
				icon={allComplete ? headerCompleteIcon : headerTodoIcon}
			/>
		</span>
		<h3 class="min-w-0 flex-1 truncate text-sm font-medium text-foreground/90">
			{#if title !== undefined}{@render nodeOrText(title)}{:else}{t('title')}{/if}
		</h3>
		<span
			class={cn(
				'shrink-0 text-xs font-medium tabular-nums text-muted-foreground',
				allComplete && 'text-emerald-600 dark:text-emerald-400'
			)}
		>
			<span class="sr-only">
				{t('progress', { completed, total: items.length })}
			</span>
			<span aria-hidden="true" class="inline-flex">
				<ActionSwapRollText value={String(completed)} text={formatNumber(completed, locale)}>
					{formatNumber(completed, locale)}
				</ActionSwapRollText>
				<span>/</span>
				<span>{formatNumber(items.length, locale)}</span>
			</span>
		</span>
		<span
			aria-hidden="true"
			class="text-muted-foreground/50 transition-colors group-hover:text-muted-foreground"
			style="transform: rotate({rotate.current}deg);"
		>
			<ChevronDown class="size-3.5" />
		</span>
	</button>

	{#if currentOpen}
		<div
			id={contentId}
			role="region"
			aria-labelledby={triggerId}
			class="w-full"
			in:fadeInOut={{ reduce: reduce.current }}
			out:fadeInOut={{ reduce: reduce.current }}
		>
			<div
				bind:this={viewportEl}
				class="scrollbar-hide overflow-y-auto px-2 pb-2"
				style="max-height: {maxHeight}px;"
			>
				{#if items.length}
					<ol aria-live="polite" class="space-y-0">
						{#each items as item (item.id)}
							{@const status = item.status ?? 'pending'}
							<li
								in:rowInOut={{ reduce: reduce.current }}
								out:rowInOut={{ reduce: reduce.current }}
								class="flex min-h-9 items-center gap-2.5 rounded-xl px-1.5 py-1"
							>
								<TodoStatusIcon {status} progress={item.progress} />
								<span class="sr-only">{t(STATUS_MESSAGE[status])}: </span>
								<span
									class={cn(
										'min-w-0 flex-1 truncate text-sm leading-5',
										status === 'pending' && 'text-muted-foreground/65',
										status === 'in-progress' && 'text-foreground',
										status === 'completed' && 'text-muted-foreground/60',
										status === 'cancelled' && 'text-muted-foreground/55'
									)}
								>
									<span class="relative inline-block max-w-full">
										{@render nodeOrText(item.title)}
										<span
											aria-hidden="true"
											class="absolute inset-x-0 top-1/2 h-px origin-left bg-current rtl:origin-right"
											style="transform: scaleX({status === 'completed' ? 1 : 0}); opacity: {status ===
											'completed'
												? 1
												: 0}; transition: transform {reduce.current
												? 0
												: 280}ms cubic-bezier(0.16, 1, 0.3, 1) {reduce.current
												? 0
												: 60}ms, opacity {reduce.current
												? 0
												: 280}ms cubic-bezier(0.16, 1, 0.3, 1) {reduce.current
												? 0
												: 60}ms;"
										></span>
									</span>
								</span>
								{#if item.detail}
									<span class="shrink-0 text-sm text-muted-foreground/55">
										{@render nodeOrText(item.detail)}
									</span>
								{/if}
							</li>
						{/each}
					</ol>
				{:else}
					<p class="px-1.5 py-2 text-sm text-muted-foreground">
						{t('empty')}
					</p>
				{/if}
			</div>
		</div>
	{/if}
</ClipResizeFrame>
