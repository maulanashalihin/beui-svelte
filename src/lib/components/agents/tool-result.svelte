<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ToolResultStatus = 'running' | 'success' | 'error' | 'cancelled';
	export type ToolResultKind = 'terminal' | 'request' | 'custom';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const toolResultMessages = {
		running: 'Running',
		success: 'Completed',
		error: 'Failed',
		cancelled: 'Cancelled',
		copy: 'Copy result',
		copied: 'Copied',
		retry: 'Run again'
	};

	export type ToolResultMessages = typeof toolResultMessages;

	/** A node or plain text, as React's `ReactNode` was. Rendered via `nodeOrText`. */
	export type ToolResultNode = string | Snippet;

	export interface ToolResultProps {
		/** Tool name, shown in small monospace after the title. */
		tool: ToolResultNode;
		/** Heading in the header row, rolls to the new text when it changes. */
		title: ToolResultNode;
		/** The output panel content. */
		children?: Snippet;
		/** Run state, sets the status badge and auto open or fold. Default: "running" */
		status?: ToolResultStatus;
		/** Picks the header icon when no `icon` is given. Default: "custom" */
		kind?: ToolResultKind;
		/** Short muted detail after the title, e.g. a duration or count. */
		meta?: ToolResultNode;
		/** Replaces the icon chosen by `kind`. */
		icon?: ToolResultNode;
		/** Whether the output panel is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the output panel starts open when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the new open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Folds the panel when the status leaves "running". Default: true */
		collapseOnComplete?: boolean;
		/** Maximum height of the scrolling output area, in px. Default: 220 */
		maxHeight?: number;
		/** Text the copy button writes to the clipboard. Shows the copy button. */
		copyText?: string;
		/** Runs instead of the clipboard write when copy is pressed. Shows the copy button. */
		onCopy?: () => void | Promise<void>;
		/** Called when the retry button is pressed. Shows the retry button. */
		onRetry?: () => void;
		/** Override any built-in string. */
		labels?: Partial<ToolResultMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto the padded box around the output. */
		contentClass?: string;
	}

	function getSwapKey(value: ToolResultNode | undefined, fallback: string) {
		return typeof value === 'string' || typeof value === 'number'
			? String(value)
			: fallback;
	}

	function getStatusClass(status: ToolResultStatus) {
		if (status === 'running') {
			return 'text-blue-600 dark:text-blue-400';
		}
		if (status === 'success') {
			return 'text-emerald-600 dark:text-emerald-400';
		}
		if (status === 'error') {
			return 'text-rose-600 dark:text-rose-400';
		}
		return 'text-muted-foreground';
	}
</script>

<script lang="ts">
	import {
		Ban,
		Braces,
		Check,
		ChevronDown,
		CircleCheck,
		CircleX,
		Copy,
		LoaderCircle,
		RotateCcw,
		SquareTerminal,
		Wrench
	} from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import ActionSwapRollText from '../motion/action-swap/action-swap-roll-text.svelte';
	import AgentActionButton from './agent-action-button.svelte';
	import AgentDisclosure from './agent-disclosure.svelte';
	import IconSwap from './icon-swap.svelte';
	import { useStatusOpen } from './use-status-open.svelte';
	import { SPRING_SWAP } from '../../ease';
	import { useCopy } from '../../hooks/use-copy.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		tool,
		title,
		children,
		status = 'running',
		kind = 'custom',
		meta,
		icon,
		open: openProp = $bindable(),
		defaultOpen = true,
		onOpenChange,
		collapseOnComplete = true,
		maxHeight = 220,
		copyText,
		onCopy,
		onRetry,
		labels,
		class: className,
		contentClass
	}: ToolResultProps = $props();

	const t = useMessages('toolResult', toolResultMessages, () => labels);
	const reduce = useReducedMotion();

	const baseId = untrack(() => Math.random().toString(36).slice(2, 10));
	const triggerId = `${baseId}-trigger`;
	const contentId = `${baseId}-content`;

	let viewportEl = $state<HTMLDivElement | null>(null);
	const copyState = useCopy(() => ({ text: copyText, onCopy }));
	const copied = $derived(copyState.copied);

	// Opens when the tool starts running; folds when it stops, if asked to.
	const statusOpen = useStatusOpen<ToolResultStatus>({
		status: () => status,
		initialStatus: () => untrack(() => status),
		open: () => openProp,
		setOpenProp: (next) => {
			openProp = next;
		},
		defaultOpen: () => defaultOpen,
		onOpenChange: (next) => onOpenChange?.(next),
		decide: (previous, next) => {
			if (previous !== 'running' && next === 'running') return true;
			if (previous === 'running' && next !== 'running' && collapseOnComplete) return false;
			return undefined;
		}
	});
	const currentOpen = $derived(statusOpen.current);

	const running = $derived(status === 'running');
	const canCopy = $derived(Boolean(copyText || onCopy));
	const titleKey = $derived(getSwapKey(title, status));
	const metaKey = $derived(getSwapKey(meta, `${status}-meta`));
	const toolKey = $derived(getSwapKey(tool, `${status}-tool`));
	const statusLabel = $derived(t(status));

	const rotate = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		rotate.target = currentOpen ? 180 : 0;
		if (reduce.current) void rotate.set(currentOpen ? 180 : 0, { instant: true });
	});

	$effect(() => {
		void copyText;
		void status;
		void currentOpen;
		const viewport = viewportEl;
		if (!viewport || !currentOpen || !running) return;
		const frame = requestAnimationFrame(() => {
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

{#snippet nodeOrText(node: ToolResultNode | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet terminalIcon()}
	<SquareTerminal class="size-4" />
{/snippet}

{#snippet requestIcon()}
	<Braces class="size-4" />
{/snippet}

{#snippet customIcon()}
	<Wrench class="size-4" />
{/snippet}

{#snippet runningIcon()}
	<LoaderCircle class={cn('size-3', !reduce.current && 'animate-spin')} />
{/snippet}

{#snippet successIcon()}
	<CircleCheck class="size-3" />
{/snippet}

{#snippet errorIcon()}
	<CircleX class="size-3" />
{/snippet}

{#snippet cancelledIcon()}
	<Ban class="size-3" />
{/snippet}

{#snippet checkIcon()}
	<Check class="size-3.5" />
{/snippet}

{#snippet copyIcon()}
	<Copy class="size-3.5" />
{/snippet}

<div
	data-state={status}
	aria-busy={running}
	class={cn('w-full text-sm', className)}
>
	<button
		id={triggerId}
		type="button"
		aria-expanded={currentOpen}
		aria-controls={contentId}
		onclick={() => statusOpen.set(!currentOpen)}
		class="group flex min-h-9 w-full items-center gap-2 rounded-full py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
	>
		<span
			aria-hidden="true"
			class="grid size-4 shrink-0 place-items-center text-muted-foreground"
		>
			{#if icon !== undefined}
				{@render nodeOrText(icon)}
			{:else if kind === 'terminal'}
				{@render terminalIcon()}
			{:else if kind === 'request'}
				{@render requestIcon()}
			{:else}
				{@render customIcon()}
			{/if}
		</span>
		<span class="flex min-w-0 flex-1 items-baseline gap-2">
			<span class="min-w-0 truncate font-medium text-foreground/90">
				<ActionSwapRollText
					value={titleKey}
					text={typeof title === 'string' ? title : undefined}
				>
					{@render nodeOrText(title)}
				</ActionSwapRollText>
			</span>
			{#if meta}
				<span class="shrink-0 text-xs text-muted-foreground/60">
					<ActionSwapRollText
						value={metaKey}
						text={typeof meta === 'string' ? meta : undefined}
					>
						{@render nodeOrText(meta)}
					</ActionSwapRollText>
				</span>
			{/if}
			<span class="min-w-0 truncate font-mono text-[11px] text-muted-foreground/55">
				<ActionSwapRollText
					value={toolKey}
					text={typeof tool === 'string' ? tool : undefined}
				>
					{@render nodeOrText(tool)}
				</ActionSwapRollText>
			</span>
		</span>
		<span
			class={cn(
				'inline-flex shrink-0 items-center gap-1 text-[11px] font-medium',
				getStatusClass(status)
			)}
		>
			<IconSwap
				id={status}
				icon={status === 'running'
					? runningIcon
					: status === 'success'
						? successIcon
						: status === 'error'
							? errorIcon
							: cancelledIcon}
			/>
			<ActionSwapRollText value={status} text={statusLabel}>
				{statusLabel}
			</ActionSwapRollText>
		</span>
		<span
			aria-hidden="true"
			class="shrink-0 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground"
			style="transform: rotate({rotate.current}deg);"
		>
			<ChevronDown class="size-3.5" />
		</span>
	</button>

	<AgentDisclosure id={contentId} role="region" aria-labelledby={triggerId} open={currentOpen}>
		<div class="pt-1.5 pl-6">
			<div class="overflow-hidden rounded-xl bg-muted/80">
				<div
					bind:this={viewportEl}
					role="log"
					aria-live="polite"
					class="scrollbar-hide overflow-y-auto"
					style="max-height: {maxHeight}px;"
				>
					<div class={cn('p-3', contentClass)}>{@render children?.()}</div>
				</div>

				{#if canCopy || onRetry}
					<div class="flex items-center gap-0.5 px-2 pb-1.5">
						{#if canCopy}
							<AgentActionButton
								label={copied ? t('copied') : t('copy')}
								onclick={() => void copyState.copy()}
							>
								<IconSwap
									id={copied ? 'copied' : 'copy'}
									icon={copied ? checkIcon : copyIcon}
								/>
							</AgentActionButton>
						{/if}
						{#if onRetry}
							<AgentActionButton label={t('retry')} onclick={() => onRetry?.()}>
								<RotateCcw class="size-3.5" />
							</AgentActionButton>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</AgentDisclosure>
</div>
