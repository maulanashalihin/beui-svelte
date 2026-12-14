<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	export type ToolApprovalStatus =
		| 'pending'
		| 'approving'
		| 'approved'
		| 'denied'
		| 'running'
		| 'complete'
		| 'error';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const toolApprovalMessages = {
		title: 'Allow this tool to run?',
		viewDetails: 'View details',
		allowOnce: 'Allow once',
		alwaysAllow: 'Always allow',
		deny: 'Deny',
		pending: 'Approval required',
		approving: 'Approving',
		approved: 'Approved',
		denied: 'Denied',
		running: 'Running',
		complete: 'Completed',
		error: 'Failed'
	};

	export type ToolApprovalMessages = typeof toolApprovalMessages;

	export interface ToolApprovalParameter {
		/** Unique key for the row. */
		id: string;
		/** Parameter name, shown muted in the left column of the details. */
		label: string | Snippet;
		/** Parameter value, shown in monospace in the right column. */
		value: string | Snippet;
	}

	export interface ToolApprovalProps {
		/** Tool name shown in monospace under the title. */
		tool: string | Snippet;
		/** Heading for the request. Default: "Allow this tool to run?" */
		title?: string | Snippet;
		/** Short explanation of what the tool will do. */
		description?: string | Snippet;
		/** Arguments listed in the expandable details panel. */
		parameters?: ToolApprovalParameter[];
		/** Request state, which sets the icon, badge and action buttons. Default: "pending" */
		status?: ToolApprovalStatus;
		/** Whether the details panel is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the details panel starts expanded when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new state when the details panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Called when the "Allow once" button is pressed. */
		onApprove?: () => void;
		/** Called when "Always allow" is pressed. The button shows only when set. */
		onAlwaysAllow?: () => void;
		/** Called when the "Deny" button is pressed. */
		onDeny?: () => void;
		/** Override any built-in string. */
		labels?: Partial<ToolApprovalMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	type NodeContent = string | Snippet | undefined;

	function getStatusBadgeClass(status: ToolApprovalStatus) {
		if (status === 'pending') {
			return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
		}
		if (status === 'approving' || status === 'running') {
			return 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400';
		}
		if (status === 'approved' || status === 'complete') {
			return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
		}
		return 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400';
	}

	function actionsIn(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 120 : 220,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import {
		Check,
		ChevronDown,
		CircleAlert,
		LoaderCircle,
		ShieldCheck,
		X
	} from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import ActionSwapRollText from '../motion/action-swap/action-swap-roll-text.svelte';
	import AgentDisclosure from './agent-disclosure.svelte';
	import IconSwap from './icon-swap.svelte';
	import { useStatusOpen } from './use-status-open.svelte';

	let {
		tool,
		title,
		description,
		parameters = [],
		status = 'pending',
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		onApprove,
		onAlwaysAllow,
		onDeny,
		labels,
		class: className
	}: ToolApprovalProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('toolApproval', toolApprovalMessages, () => labels);

	const baseId = untrack(() => `beui-tool-approval-${Math.random().toString(36).slice(2, 10)}`);
	const detailsId = `${baseId}-details`;

	// The details fold once a decision is made.
	const statusOpen = useStatusOpen({
		status: () => status,
		decide: (previous, next) =>
			previous === 'pending' && next !== 'pending' ? false : undefined,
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

	const busy = $derived(status === 'approving' || status === 'running');
	const pending = $derived(status === 'pending');
	const error = $derived(status === 'error');
	const statusLabel = $derived(t(status));

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const approveScale = new Spring(1, pressOpts);
	const alwaysScale = new Spring(1, pressOpts);
	const denyScale = new Spring(1, pressOpts);

	function press(spring: Spring<number>, down: boolean) {
		spring.target = down && !reduce.current ? 0.97 : 1;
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
	data-state={status}
	aria-busy={busy}
	class={cn(
		'w-full overflow-hidden rounded-2xl border border-border/60 bg-background text-sm',
		className
	)}
>
	<div class="flex items-start gap-3 p-4">
		<span
			aria-hidden="true"
			class={cn(
				'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border/60 bg-background text-muted-foreground',
				error && 'text-destructive'
			)}
		>
			<!-- The icon tells the story of the request, so each change morphs:
			     shield, then spinner, then check or cross. -->
			<IconSwap id={busy ? 'busy' : status}>
				{#if busy}
					<LoaderCircle class={cn('size-4', !reduce.current && 'animate-spin')} />
				{:else if error}
					<CircleAlert class="size-4" />
				{:else if status === 'denied'}
					<X class="size-4" />
				{:else if status === 'approved' || status === 'complete'}
					<Check class="size-4" />
				{:else}
					<ShieldCheck class="size-4" />
				{/if}
			</IconSwap>
		</span>

		<div class="min-w-0 flex-1">
			<div class="flex min-w-0 items-start justify-between gap-3">
				<div class="min-w-0">
					<div class="font-medium text-foreground">
						{@render nodeText(title ?? t('title'))}
					</div>
					<div class="mt-0.5 truncate font-mono text-xs text-muted-foreground">
						{@render nodeText(tool)}
					</div>
				</div>
				<span
					class={cn(
						'relative shrink-0 overflow-hidden rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
						getStatusBadgeClass(status)
					)}
				>
					<!-- The label rolls up as the status moves on. -->
					<ActionSwapRollText value={status} text={statusLabel}>
						{@render nodeText(statusLabel)}
					</ActionSwapRollText>
				</span>
			</div>
			{#if description}
				<p class="mt-2 leading-5 text-muted-foreground">
					{@render nodeText(description)}
				</p>
			{/if}

			{#if parameters.length}
				<button
					type="button"
					aria-expanded={currentOpen}
					aria-controls={detailsId}
					onclick={() => setOpen(!currentOpen)}
					class="mt-2 inline-flex items-center gap-1 rounded-full text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					{t('viewDetails')}
					<span
						aria-hidden="true"
						style="transform: rotate({currentOpen ? 180 : 0}deg); transition: {reduce.current ? 'none' : 'transform 220ms cubic-bezier(0.34, 1.3, 0.64, 1)'};"
						class="inline-block"
					>
						<ChevronDown class="size-3.5" />
					</span>
				</button>
			{/if}
		</div>
	</div>

	<AgentDisclosure id={detailsId} open={currentOpen}>
		<dl class="mx-4 mb-4 grid gap-2 rounded-xl border border-border/50 bg-background/70 p-3">
			{#each parameters as parameter (parameter.id)}
				<div
					class="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-3 text-xs"
				>
					<dt class="text-muted-foreground">{@render nodeText(parameter.label)}</dt>
					<dd class="min-w-0 break-words font-mono text-foreground/85">
						{@render nodeText(parameter.value)}
					</dd>
				</div>
			{/each}
		</dl>
	</AgentDisclosure>

	{#if pending}
		<div
			in:actionsIn={{ reduce: reduce.current }}
			class="flex flex-wrap items-center gap-2 border-t border-border/60 px-4 py-3"
		>
			<button
				type="button"
				style="transform: scale({approveScale.current});"
				onclick={onApprove}
				onpointerdown={() => press(approveScale, true)}
				onpointerup={() => press(approveScale, false)}
				onpointerleave={() => press(approveScale, false)}
				onpointercancel={() => press(approveScale, false)}
				class="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
			>
				{t('allowOnce')}
			</button>
			{#if onAlwaysAllow}
				<button
					type="button"
					style="transform: scale({alwaysScale.current});"
					onclick={onAlwaysAllow}
					onpointerdown={() => press(alwaysScale, true)}
					onpointerup={() => press(alwaysScale, false)}
					onpointerleave={() => press(alwaysScale, false)}
					onpointercancel={() => press(alwaysScale, false)}
					class="rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-medium text-foreground outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring"
				>
					{t('alwaysAllow')}
				</button>
			{/if}
			<button
				type="button"
				style="transform: scale({denyScale.current});"
				onclick={onDeny}
				onpointerdown={() => press(denyScale, true)}
				onpointerup={() => press(denyScale, false)}
				onpointerleave={() => press(denyScale, false)}
				onpointercancel={() => press(denyScale, false)}
				class="rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			>
				{t('deny')}
			</button>
		</div>
	{/if}
</div>
