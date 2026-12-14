<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../../easing';
	import type { ApprovalCardMessages } from './messages';
	import type { ApprovalCardStatus } from './types';

	export { approvalCardMessages } from './messages';
	export type { ApprovalCardMessages };
	export type { ApprovalCardStatus };
	export type {
		ApprovalCardAnswer,
		ApprovalCardAnswers,
		ApprovalCardOption,
		ApprovalCardProps,
		ApprovalCardQuestion
	} from './types';

	const STATUS_MESSAGE = {
		pending: 'inputRequired',
		submitting: 'submitting',
		approved: 'approved',
		rejected: 'rejected',
		'changes-requested': 'changesRequested',
		answered: 'answered'
	} as const satisfies Record<ApprovalCardStatus, keyof ApprovalCardMessages>;

	function getStatusClass(status: ApprovalCardStatus) {
		if (status === 'approved' || status === 'answered') {
			return 'text-emerald-600 dark:text-emerald-400';
		}
		if (status === 'rejected') return 'text-rose-600 dark:text-rose-400';
		if (status === 'changes-requested') {
			return 'text-amber-600 dark:text-amber-400';
		}
		return 'text-muted-foreground';
	}

	function getStatusBadgeClass(status: ApprovalCardStatus) {
		if (status === 'pending' || status === 'changes-requested') {
			return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
		}
		if (status === 'submitting') {
			return 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400';
		}
		if (status === 'approved' || status === 'answered') {
			return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
		}
		return 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400';
	}

	// `direction` is the step direction (1 forward, -1 back). The leaving
	// question goes faster than the new one arrives.
	function questionIn(_node: Element, params: { direction: number; reduce: boolean }) {
		const d = params.direction;
		return {
			duration: params.reduce ? 0 : 200,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateX(${(1 - t) * 10 * d}px);`
		};
	}

	function questionOut(_node: Element, params: { direction: number; reduce: boolean }) {
		const d = params.direction;
		return {
			duration: params.reduce ? 0 : 120,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateX(${(1 - t) * -8 * d}px);`
		};
	}

	function fadeIn(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 200,
			delay: params.reduce ? 0 : 60,
			easing: easeOut,
			css: (t: number) => `opacity: ${t};`
		};
	}

	type NodeContent = string | Snippet | undefined;
</script>

<script lang="ts">
	import {
		ArrowLeft,
		ArrowRight,
		Check,
		CircleHelp,
		LoaderCircle,
		MessageSquareText,
		X
	} from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import ButtonBase from '../../motion/button/button-base.svelte';
	import Checkbox from '../../motion/checkbox.svelte';
	import Input from '../../motion/input.svelte';
	import RadioGroup from '../../motion/radio-group.svelte';
	import RadioGroupItem from '../../motion/radio-group-item.svelte';
	import ActionSwapRollText from '../../motion/action-swap/action-swap-roll-text.svelte';
	import Tooltip from '../../motion/tooltip/tooltip.svelte';
	import ClipResizeFrame from '../clip-resize-frame.svelte';
	import IconSwap from '../icon-swap.svelte';
	import { approvalCardMessages as approvalCardDefaults } from './messages';
	import type {
		ApprovalCardAnswer,
		ApprovalCardAnswers,
		ApprovalCardProps,
		ApprovalCardQuestion
	} from './types';

	let {
		title,
		description,
		children,
		questions = [],
		status = 'pending',
		answers: answersProp = $bindable(),
		defaultAnswers = {},
		onAnswersChange,
		step: stepProp = $bindable(),
		defaultStep = 0,
		onStepChange,
		onSubmit,
		onApprove,
		onReject,
		onRequestChanges,
		onDismiss,
		approveLabel,
		submitLabel,
		result,
		labels,
		class: className
	}: ApprovalCardProps = $props();

	const t = useMessages('approvalCard', approvalCardDefaults, () => labels);
	const reduce = useReducedMotion();

	const EMPTY_ANSWER: ApprovalCardAnswer = { selected: [], custom: '' };

	let internalAnswers = $state<ApprovalCardAnswers>(untrack(() => defaultAnswers));
	let internalStep = $state(untrack(() => defaultStep));
	// Which way the last step went: 1 forward, -1 back. Set before the step
	// changes, so the question that leaves and the one that enters agree.
	let direction = $state<1 | -1>(1);
	let autoAdvanceTimer: ReturnType<typeof setTimeout> | undefined;

	const currentAnswers = $derived(answersProp === undefined ? internalAnswers : answersProp);
	const currentStep = $derived(
		Math.min(Math.max(0, stepProp === undefined ? internalStep : stepProp), Math.max(0, questions.length - 1))
	);
	const question: ApprovalCardQuestion | undefined = $derived(questions[currentStep]);
	const questionMode = $derived(questions.length > 0);
	const multipleQuestions = $derived(questions.length > 1);
	const pending = $derived(status === 'pending');
	const busy = $derived(status === 'submitting');
	const interactive = $derived(pending || busy);
	const currentAnswer: ApprovalCardAnswer = $derived(
		question ? (currentAnswers[question.id] ?? EMPTY_ANSWER) : EMPTY_ANSWER
	);
	const displayTitle = $derived(question?.title ?? title ?? t('title'));
	const titleKey = $derived(question?.id ?? String(status));
	const statusLabel = $derived(t(STATUS_MESSAGE[status]));
	const isLastStep = $derived(currentStep === questions.length - 1);

	function isAnswered(answer: ApprovalCardAnswer) {
		return answer.selected.length > 0 || Boolean(answer.custom?.trim());
	}

	function clearAutoAdvance() {
		if (autoAdvanceTimer === undefined) return;
		clearTimeout(autoAdvanceTimer);
		autoAdvanceTimer = undefined;
	}

	$effect(() => () => clearAutoAdvance());

	function setAnswers(next: ApprovalCardAnswers) {
		if (answersProp === undefined) internalAnswers = next;
		else answersProp = next;
		onAnswersChange?.(next);
	}

	function setStep(next: number) {
		clearAutoAdvance();
		direction = next < currentStep ? -1 : 1;
		if (stepProp === undefined) internalStep = next;
		else stepProp = next;
		onStepChange?.(next);
	}

	function updateCurrentAnswer(next: ApprovalCardAnswer) {
		if (!question) return;
		setAnswers({ ...currentAnswers, [question.id]: next });
	}

	function continueQuestion() {
		if (currentStep < questions.length - 1) {
			setStep(currentStep + 1);
			return;
		}
		onSubmit?.(currentAnswers);
	}

	function queueAutoAdvance() {
		if (
			!question ||
			question.multiple ||
			question.autoAdvance === false ||
			currentStep >= questions.length - 1 ||
			busy
		) {
			return;
		}
		clearAutoAdvance();
		const queuedFor = question.id;
		autoAdvanceTimer = setTimeout(() => {
			autoAdvanceTimer = undefined;
			// Read the card as it is now: the question may have changed, or the
			// card may no longer be waiting for an answer.
			if (!pending || question?.id !== queuedFor) return;
			if (currentStep >= questions.length - 1) return;
			setStep(currentStep + 1);
		}, 240);
	}
</script>

{#snippet nodeText(value: NodeContent)}
	{#if typeof value === 'string'}
		{value}
	{:else if value}
		{@render value()}
	{/if}
{/snippet}

{#snippet questionOptions()}
	{#if question}
		{@const q = question}
		<div class="mt-3">
			{#if q.options?.length}
				{#if q.multiple}
					<div class="grid gap-0.5">
						{#each q.options as option (option.value)}
						<Checkbox
							checked={currentAnswer.selected.includes(option.value)}
							disabled={busy || option.disabled}
							label={option.label}
							description={option.description}
							onCheckedChange={(checked) =>
								updateCurrentAnswer({
									...currentAnswer,
									selected: checked
										? [...currentAnswer.selected, option.value]
										: currentAnswer.selected.filter((v) => v !== option.value)
								})}
							class="min-h-9 rounded-lg px-1.5 py-1"
						/>
					{/each}
				</div>
			{:else}
				<RadioGroup
					value={currentAnswer.selected[0] ?? ''}
					onValueChange={(value) => {
						updateCurrentAnswer({ selected: [value], custom: '' });
						queueAutoAdvance();
					}}
					class="gap-0.5"
				>
					{#each q.options as option (option.value)}
						<RadioGroupItem
							value={option.value}
							label={option.label}
							description={option.description}
							disabled={busy || option.disabled}
							class="min-h-9 rounded-lg px-1.5 py-1"
						/>
					{/each}
				</RadioGroup>
			{/if}
		{/if}

		{#if q.allowCustom}
			<Input
				value={currentAnswer.custom ?? ''}
				disabled={busy}
				placeholder={q.customPlaceholder ?? t('customPlaceholder')}
				onChange={(value) =>
					updateCurrentAnswer({
						selected: q.multiple ? currentAnswer.selected : [],
						custom: value
					})}
				class={cn('p-0.5', q.options?.length && 'mt-1.5')}
				classNames={{
					field: 'h-10 rounded-full border border-border bg-transparent',
					input: 'px-4 text-sm'
				}}
			/>
		{/if}
		</div>
	{/if}
{/snippet}

{#snippet progressDots()}
	<span class="flex gap-1.5">
		<span class="sr-only">
			{t('questionProgress', { current: currentStep + 1, total: questions.length })}
		</span>
		{#each questions as item, index (item.id)}
			<span
				aria-hidden="true"
				style="transform: scale({reduce.current || index === currentStep ? 1 : 0.75}); opacity: {index <= currentStep ? 1 : 0.35}; transition: transform 220ms cubic-bezier(0.34, 1.3, 0.64, 1), opacity 220ms cubic-bezier(0.16, 1, 0.3, 1);"
				class="size-1.5 rounded-full bg-foreground"
			></span>
		{/each}
	</span>
{/snippet}

{#snippet dismissTip()}
	{t('dismiss')}
{/snippet}
{#snippet previousTip()}
	{t('previousQuestion')}
{/snippet}
{#snippet nextTip()}
	{t('nextQuestion')}
{/snippet}

<!-- The card's bottom edge glides when it grows or shrinks (a step with
     more options, or the form folding away on submit) instead of jumping. -->
<ClipResizeFrame
	data-state={status}
	aria-busy={busy}
	class={cn('w-full text-sm', className)}
	contentClass="p-4"
>
	<div class="flex items-start gap-3">
		<span
			aria-hidden="true"
			class={cn('grid size-5 shrink-0 place-items-center text-muted-foreground', getStatusClass(status))}
		>
			<IconSwap id={busy ? 'busy' : interactive ? 'ask' : status}>
				{#if busy}
					<LoaderCircle class={cn('size-4', !reduce.current && 'animate-spin')} />
				{:else if interactive}
					{#if questionMode}
						<CircleHelp class="size-4" />
					{:else}
						<MessageSquareText class="size-4" />
					{/if}
				{:else if status === 'rejected'}
					<X class="size-4" />
				{:else}
					<Check class="size-4" />
				{/if}
			</IconSwap>
		</span>

		<div class="relative min-w-0 flex-1">
			<div class="flex min-w-0 items-start gap-3">
				<h3 class="min-w-0 flex-1 text-base font-medium leading-5 text-foreground">
					<ActionSwapRollText
						value={titleKey}
						text={typeof displayTitle === 'string' ? displayTitle : undefined}
					>
						{@render nodeText(displayTitle)}
					</ActionSwapRollText>
				</h3>
				{#if questionMode && interactive}
					{#if multipleQuestions}
						<span class="shrink-0 text-xs tabular-nums text-muted-foreground/65">
							{t('stepCount', { current: currentStep + 1, total: questions.length })}
						</span>
					{/if}
				{:else}
					<span
						class={cn(
							'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
							getStatusBadgeClass(status)
						)}
					>
						<ActionSwapRollText value={status} text={statusLabel}>
							{@render nodeText(statusLabel)}
						</ActionSwapRollText>
					</span>
				{/if}
				{#if onDismiss}
					<Tooltip content={dismissTip} side="top">
						<button
							type="button"
							aria-label={t('dismiss')}
							onclick={onDismiss}
							class="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							<X class="size-4" />
						</button>
					</Tooltip>
				{/if}
			</div>

			{#if interactive}
				<div>
					{#if questionMode && question}
						<!-- Forward slides in from the right, back from the left, so the
						     steps read as a row the card moves along. -->
						{#key question.id}
							<div
								in:questionIn={{ direction, reduce: reduce.current }}
								out:questionOut={{ direction, reduce: reduce.current }}
							>
								{#if question.description}
									<p class="mt-1 leading-5 text-muted-foreground">
										{@render nodeText(question.description)}
									</p>
								{/if}
								{@render questionOptions()}
							</div>
						{/key}
					{:else}
						<div>
							{#if description}
								<p class="mt-1 leading-5 text-muted-foreground">
									{@render nodeText(description)}
								</p>
							{/if}
							{#if children}
								<div class="mt-3">{@render children()}</div>
							{/if}
						</div>
					{/if}

					{#if questionMode}
						<div class="mt-4 flex items-center gap-3">
							{#if multipleQuestions}
								<Tooltip content={previousTip} side="top">
									<ButtonBase
										variant="ghost"
										size="icon"
										aria-label={t('previousQuestion')}
										disabled={busy || currentStep === 0}
										onclick={() => setStep(currentStep - 1)}
										class="rounded-full"
									>
										<ArrowLeft class="size-4" />
									</ButtonBase>
								</Tooltip>
								{@render progressDots()}
							{/if}
							<Tooltip content={isLastStep ? undefined : nextTip} side="top">
								<ButtonBase
									size={isLastStep ? 'sm' : 'icon'}
									aria-label={isLastStep ? t('submit') : t('nextQuestion')}
									disabled={busy || !isAnswered(currentAnswer)}
									onclick={continueQuestion}
									class="ml-auto rounded-full"
								>
									{#if busy}
										<LoaderCircle class={cn('size-4', !reduce.current && 'animate-spin')} />
									{:else if isLastStep}
										{@render nodeText(submitLabel ?? t('submit'))}
										<ArrowRight class="size-3.5" />
									{:else}
										<ArrowRight class="size-4" />
									{/if}
								</ButtonBase>
							</Tooltip>
						</div>
					{:else}
						<div class="mt-4 flex flex-wrap items-center gap-2">
							<ButtonBase size="sm" disabled={busy} onclick={onApprove} class="rounded-full">
								{@render nodeText(approveLabel ?? t('approve'))}
							</ButtonBase>
							{#if onRequestChanges}
								<ButtonBase
									variant="secondary"
									size="sm"
									disabled={busy}
									onclick={onRequestChanges}
									class="rounded-full"
								>
									{t('requestChanges')}
								</ButtonBase>
							{/if}
							{#if onReject}
								<ButtonBase
									variant="ghost"
									size="sm"
									disabled={busy}
									onclick={onReject}
									class="rounded-full text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
								>
									{t('reject')}
								</ButtonBase>
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p
					in:fadeIn={{ reduce: reduce.current }}
					class="mt-1 text-sm text-muted-foreground"
				>
					{@render nodeText(result ?? statusLabel)}
				</p>
			{/if}
		</div>
	</div>
</ClipResizeFrame>
