<script lang="ts" module>
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const promptInputMessages = {
		placeholder: 'Ask the agent to do something…',
		label: 'Prompt',
		addToPrompt: 'Add to prompt',
		chooseModel: 'Choose model',
		send: 'Send prompt',
		stop: 'Stop generating',
		commands: 'Commands'
	};

	export type PromptInputMessages = typeof promptInputMessages;

	/** A node or plain text, as React's `ReactNode` was. Rendered via `nodeOrText`. */
	export type PromptNode = string | Snippet;

	export interface PromptModel {
		/** Unique key, passed to `onModelChange` and `onSubmit`. */
		value: string;
		/** Name shown in the model menu and on its trigger when selected. */
		label: PromptNode;
		/** Icon before the label in the menu and on the trigger. */
		icon?: PromptNode;
		/** Stops the model from being picked. */
		disabled?: boolean;
	}

	export interface PromptAction {
		/** Unique key, passed to `onAction` when the item is chosen. */
		value: string;
		/** Item text in the add menu. */
		label: PromptNode;
		/** Muted line under the label. */
		description?: PromptNode;
		/** Icon before the label. */
		icon?: PromptNode;
		/** Stops the item from being chosen. */
		disabled?: boolean;
	}

	export interface PromptCommand {
		/** What follows the slash: typing `/value` finds it, and picking it writes `/value ` into the prompt. */
		value: string;
		/** Name shown in the command list. Also matched while typing. */
		label: string;
		/** Muted line beside the label. */
		description?: PromptNode;
		/** Icon before the label. */
		icon?: PromptNode;
	}

	export interface PromptInputProps
		extends Omit<
			HTMLTextareaAttributes,
			'class' | 'value' | 'defaultValue' | 'children'
		> {
		/** The prompt text, for controlled use (`bind:value`). */
		value?: string;
		/** The initial prompt text when uncontrolled. Default: "" */
		defaultValue?: string;
		/** Called with the new text on every edit. */
		onValueChange?: (value: string) => void;
		/** Models listed in the model menu. Hidden when empty. */
		models?: PromptModel[];
		/** The selected model's value, for controlled use (`bind:model`). */
		model?: string;
		/** The initial model when uncontrolled. Default: the first model */
		defaultModel?: string;
		/** Called with the model's value when a model is picked. */
		onModelChange?: (model: string) => void;
		/** Items in the add menu next to the input. Hidden when empty. */
		actions?: PromptAction[];
		/** Called with the action's value when an add menu item is chosen. */
		onAction?: (action: string) => void;
		/** Slash commands. Typing `/` at the start of a word lists them above the input. Hidden when empty. */
		commands?: PromptCommand[];
		/** Called with the command's value when a slash command is picked. */
		onCommand?: (command: string) => void;
		/** Called with the trimmed prompt and selected model on Enter or the send button. */
		onSubmit?: (value: string, model?: string) => void | Promise<void>;
		/** Swaps send for a stop button and blocks new prompts. Default: false */
		loading?: boolean;
		/** Called when the stop button is pressed while loading. */
		onStop?: () => void;
		/** Height of the empty input, in text rows. Default: 2 */
		minRows?: number;
		/** Rows the input grows to before it scrolls. Default: 8 */
		maxRows?: number;
		/** Extra controls placed between the add menu and the model menu. */
		leadingAction?: Snippet;
		/** Override any built-in string. */
		labels?: Partial<PromptInputMessages>;
		/** Classes merged onto the form element. */
		class?: string;
	}

	/** One identity for the default, so the filtered list stays stable. */
	const NO_COMMANDS: PromptCommand[] = [];
	const NO_MODELS: PromptModel[] = [];
	const NO_ACTIONS: PromptAction[] = [];
</script>

<script lang="ts">
	import { ArrowUp, ChevronDown, Plus, Square } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import Button from '../motion/button/button-base.svelte';
	import DropdownMenu from '../motion/dropdown-menu.svelte';
	import DropdownMenuContent from '../motion/dropdown-menu-content.svelte';
	import DropdownMenuItem from '../motion/dropdown-menu-item.svelte';
	import DropdownMenuRadioGroup from '../motion/dropdown-menu-radio-group.svelte';
	import DropdownMenuRadioItem from '../motion/dropdown-menu-radio-item.svelte';
	import DropdownMenuTrigger from '../motion/dropdown-menu-trigger.svelte';
	import { MENU_ITEM_CLASS } from '../motion/menu/menu-item.svelte';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import ClipResizeFrame from './clip-resize-frame.svelte';
	import IconSwap from './icon-swap.svelte';
	import { SPRING_LAYOUT, SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { cn } from '../../utils';

	let {
		value: valueProp = $bindable(),
		defaultValue = '',
		onValueChange,
		models = NO_MODELS,
		model: modelProp = $bindable(),
		defaultModel,
		onModelChange,
		actions = NO_ACTIONS,
		onAction,
		commands = NO_COMMANDS,
		onCommand,
		onSubmit,
		loading = false,
		onStop,
		minRows = 2,
		maxRows = 8,
		leadingAction,
		labels,
		class: className,
		disabled = false,
		placeholder,
		'aria-label': ariaLabelProp,
		onkeydown: onKeyDownProp,
		oninput: onInputProp,
		onselect: onSelectProp,
		...rest
	}: PromptInputProps = $props();

	const t = useMessages('promptInput', promptInputMessages, () => labels);
	const reduce = useReducedMotion();

	let textareaEl = $state<HTMLTextAreaElement | null>(null);
	let measurementEl = $state<HTMLDivElement | null>(null);
	let listboxEl = $state<HTMLDivElement | null>(null);

	let internalValue = $state(untrack(() => defaultValue));
	let internalModel = $state<string | undefined>(
		untrack(() => defaultModel ?? models[0]?.value)
	);
	let actionsOpen = $state(false);
	let modelsOpen = $state(false);

	const currentValue = $derived(valueProp === undefined ? internalValue : valueProp);
	const currentModelValue = $derived(modelProp === undefined ? internalModel : modelProp);
	const currentModel = $derived(models.find((option) => option.value === currentModelValue));
	const canSubmit = $derived(Boolean(currentValue.trim()) && !disabled && !loading);

	// Slash commands: the word before the caret, when it starts with `/`.
	let caret = $state(untrack(() => (valueProp ?? defaultValue).length));
	// Escape closes the list for the slash it was opened by, until another one.
	let dismissedAt = $state(-1);
	const baseId = untrack(() => `beui-prompt-${Math.random().toString(36).slice(2, 10)}`);
	const slash = $derived(
		commands.length ? /(?:^|\s)\/([\w-]*)$/.exec(currentValue.slice(0, caret)) : null
	);
	const query = $derived(slash ? slash[1].toLowerCase() : '');
	const slashAt = $derived(slash ? caret - slash[1].length - 1 : -1);
	const matches = $derived(
		slash
			? commands.filter(
					(command) =>
						command.value.toLowerCase().includes(query) ||
						command.label.toLowerCase().includes(query)
				)
			: NO_COMMANDS
	);
	const slashOpen = $derived(matches.length > 0 && slashAt !== dismissedAt && !disabled);
	const commandRows = $derived(matches.map((command) => ({ id: command.value })));
	const rowCursor = useRowCursor(
		() => commandRows,
		() => query
	);
	const activeIndex = $derived(rowCursor.activeIndex);
	const activeCommand = $derived(slashOpen ? matches[activeIndex] : undefined);
	const listId = `${baseId}-commands`;
	const optionId = (value: string) => `${baseId}-command-${value}`;
	// Pointer moves glide the highlight; arrow keys jump it, a spring would
	// only trail behind fast arrowing.
	let glide = $state(false);

	// Shared highlight rect over the active command row.
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlY = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlVisible = $state(false);

	function measureHighlight() {
		const list = listboxEl;
		const command = activeCommand;
		if (!list || !command || !slashOpen) {
			hlVisible = false;
			return;
		}
		const item = list.querySelector<HTMLElement>(`#${CSS.escape(optionId(command.value))}`);
		if (!item) {
			hlVisible = false;
			return;
		}
		const lr = list.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const ty = ir.top - lr.top + list.scrollTop;
		if (reduce.current || !glide || !hlVisible) {
			void hlY.set(ty, { instant: true });
			void hlH.set(ir.height, { instant: true });
		} else {
			hlY.target = ty;
			hlH.target = ir.height;
		}
		hlVisible = true;
	}

	$effect(() => {
		void activeIndex;
		void slashOpen;
		void matches;
		measureHighlight();
		const list = listboxEl;
		if (!list) return;
		list.addEventListener('scroll', measureHighlight, { passive: true });
		return () => list.removeEventListener('scroll', measureHighlight);
	});

	// List entrance/exit: rises a few px out of the input as it fades in, and
	// drops back faster. Focus stays in the input, which drives it.
	const listProgress = new Tween(0, { duration: 180, easing: easeOut });
	let listPresent = $state(false);
	$effect(() => {
		if (slashOpen) {
			listPresent = true;
			void listProgress.set(1, { duration: 180, easing: easeOut });
			return;
		}
		if (!listPresent) return;
		void listProgress.set(0, { duration: 120, easing: easeOut });
		const timer = setTimeout(() => (listPresent = false), 120);
		return () => clearTimeout(timer);
	});

	function setValue(next: string) {
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	function setModel(next: string) {
		if (modelProp === undefined) internalModel = next;
		else modelProp = next;
		onModelChange?.(next);
	}

	function pickCommand(command: PromptCommand) {
		const inserted = `/${command.value} `;
		const next = currentValue.slice(0, slashAt) + inserted + currentValue.slice(caret);
		const nextCaret = slashAt + inserted.length;
		setValue(next);
		caret = nextCaret;
		onCommand?.(command.value);
		requestAnimationFrame(() => {
			textareaEl?.focus({ preventScroll: true });
			textareaEl?.setSelectionRange(nextCaret, nextCaret);
		});
	}

	function resizeTextarea() {
		const textarea = textareaEl;
		const measurement = measurementEl;
		if (!textarea || !measurement || textarea.value !== currentValue) return;
		const lineHeight = 24;
		const nextHeight = Math.min(
			Math.max(measurement.scrollHeight, minRows * lineHeight),
			maxRows * lineHeight
		);
		const height = `${nextHeight}px`;
		if (textarea.style.height !== height) textarea.style.height = height;
	}

	$effect(() => {
		void currentValue;
		void minRows;
		void maxRows;
		resizeTextarea();
	});

	$effect(() => {
		const textarea = textareaEl;
		if (!textarea || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(resizeTextarea);
		observer.observe(textarea);
		return () => observer.disconnect();
	});

	function submit(event?: SubmitEvent) {
		event?.preventDefault();
		const prompt = currentValue.trim();
		if (!prompt || disabled || loading) return;
		onSubmit?.(prompt, currentModelValue);
		if (valueProp === undefined) internalValue = '';
		textareaEl?.focus({ preventScroll: true });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		onKeyDownProp?.(event);
		if (slashOpen && !event.defaultPrevented && !event.isComposing) {
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault();
				glide = false;
				rowCursor.moveActive(event.key === 'ArrowDown' ? 1 : -1);
				return;
			}
			if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
				event.preventDefault();
				if (activeCommand) pickCommand(activeCommand);
				return;
			}
			if (event.key === 'Escape') {
				event.preventDefault();
				dismissedAt = slashAt;
				return;
			}
		}
		if (
			event.defaultPrevented ||
			event.key !== 'Enter' ||
			event.shiftKey ||
			event.isComposing
		) {
			return;
		}
		event.preventDefault();
		submit();
	}

	const addRotate = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	const modelRotate = new Spring(0, {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	});
	$effect(() => {
		addRotate.target = actionsOpen ? 45 : 0;
		if (reduce.current) void addRotate.set(actionsOpen ? 45 : 0, { instant: true });
	});
	$effect(() => {
		modelRotate.target = modelsOpen ? 180 : 0;
		if (reduce.current) void modelRotate.set(modelsOpen ? 180 : 0, { instant: true });
	});
</script>

{#snippet nodeOrText(node: PromptNode | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet addTip()}
	{t('addToPrompt')}
{/snippet}

{#snippet modelTip()}
	{t('chooseModel')}
{/snippet}

{#snippet sendTip()}
	{loading ? t('stop') : t('send')}
{/snippet}

{#snippet sendIcon()}
	{#if loading}
		<Square class="size-3 fill-current" />
	{:else}
		<ArrowUp class="size-4" />
	{/if}
{/snippet}

<form
	onsubmit={submit}
	class={cn(
		'relative w-full rounded-3xl border border-border/80 bg-background p-2 transition-colors focus-within:border-foreground/25',
		disabled && 'opacity-60',
		className
	)}
>
	<div
		bind:this={measurementEl}
		aria-hidden="true"
		class="pointer-events-none invisible absolute inset-x-2 top-0 px-2 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:break-word]"
	>
		{`${currentValue}\u200b`}
	</div>

	{#if listPresent}
		<div
			class="absolute inset-x-0 bottom-full z-20 mb-2"
			style="opacity: {listProgress.current}; transform: {reduce.current
				? 'none'
				: `translateY(${6 * (1 - listProgress.current)}px) scale(${0.98 + 0.02 * listProgress.current})`}; transform-origin: bottom left;"
		>
			<ClipResizeFrame edge="top" contentClass="p-2">
				<div
					bind:this={listboxEl}
					id={listId}
					role="listbox"
					aria-label={t('commands')}
					class="relative max-h-60 overflow-y-auto overscroll-contain"
				>
					{#if hlVisible}
						<span
							aria-hidden="true"
							class="pointer-events-none absolute top-0 left-0 z-0 w-full rounded-lg bg-foreground/[0.07]"
							style="height: {hlH.current}px; transform: translateY({hlY.current}px);"
						></span>
					{/if}
					{#each matches as command, index (command.value)}
						{@const active = index === activeIndex}
						<button
							id={optionId(command.value)}
							type="button"
							role="option"
							aria-selected={active}
							tabindex={-1}
							onpointermove={() => {
								if (active) return;
								glide = true;
								rowCursor.moveTo(command.value);
							}}
							onpointerdown={(event) => event.preventDefault()}
							onclick={() => pickCommand(command)}
							class={cn(MENU_ITEM_CLASS, 'z-10 cursor-default gap-2.5 text-foreground')}
						>
							{#if command.icon}
								<span
									aria-hidden="true"
									class="flex shrink-0 text-muted-foreground [&_svg]:size-4"
								>
									{@render nodeOrText(command.icon)}
								</span>
							{/if}
							<span class="relative z-10 shrink-0">{command.label}</span>
							{#if command.description}
								<span class="relative z-10 min-w-0 truncate text-xs text-muted-foreground">
									{@render nodeOrText(command.description)}
								</span>
							{/if}
							<span
								class="relative z-10 ml-auto shrink-0 font-mono text-xs text-muted-foreground/70"
							>
								/{command.value}
							</span>
						</button>
					{/each}
				</div>
			</ClipResizeFrame>
		</div>
	{/if}

	<textarea
		bind:this={textareaEl}
		{...rest}
		value={currentValue}
		disabled={disabled}
		placeholder={placeholder ?? t('placeholder')}
		aria-label={ariaLabelProp ?? t('label')}
		rows={minRows}
		aria-autocomplete={commands.length ? 'list' : undefined}
		aria-controls={slashOpen ? listId : undefined}
		aria-activedescendant={activeCommand ? optionId(activeCommand.value) : undefined}
		oninput={(event) => {
			setValue(event.currentTarget.value);
			caret = event.currentTarget.selectionStart ?? currentValue.length;
			onInputProp?.(event);
		}}
		onselect={(event) => {
			caret = event.currentTarget.selectionStart ?? caret;
			onSelectProp?.(event);
		}}
		onkeydown={handleKeyDown}
		class="scrollbar-hide block w-full resize-none overflow-y-auto bg-transparent px-2 pt-1.5 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground/55"
	></textarea>

	<div class="mt-1 flex min-h-8 items-center gap-1">
		{#if actions.length}
			<DropdownMenu bind:open={actionsOpen}>
				<Tooltip content={addTip} side="top">
					<DropdownMenuTrigger
						disabled={disabled || loading}
						aria-label={t('addToPrompt')}
						class="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground data-[state=open]:bg-foreground/[0.06] data-[state=open]:text-foreground"
					>
						<span aria-hidden="true" class="flex" style="transform: rotate({addRotate.current}deg);">
							<Plus class="size-4" />
						</span>
					</DropdownMenuTrigger>
				</Tooltip>
				<DropdownMenuContent side="top" align="start" sideOffset={8} class="w-72">
					{#each actions as action (action.value)}
						<DropdownMenuItem
							disabled={action.disabled}
							onSelect={() => onAction?.(action.value)}
							textValue={typeof action.label === 'string' ? action.label : undefined}
							class="items-start"
						>
							{#if action.icon}
								<span aria-hidden="true" class="mt-0.5 flex shrink-0">
									{@render nodeOrText(action.icon)}
								</span>
							{/if}
							<span class="min-w-0 flex-1">
								<span class="block truncate">{@render nodeOrText(action.label)}</span>
								{#if action.description}
									<span
										class="block truncate text-xs leading-4 text-muted-foreground"
									>
										{@render nodeOrText(action.description)}
									</span>
								{/if}
							</span>
						</DropdownMenuItem>
					{/each}
				</DropdownMenuContent>
			</DropdownMenu>
		{/if}

		{#if leadingAction}
			{@render leadingAction()}
		{/if}

		{#if models.length}
			<DropdownMenu bind:open={modelsOpen}>
				<Tooltip content={modelTip} side="top">
					<DropdownMenuTrigger
						disabled={disabled || loading}
						class="inline-flex h-8 min-w-0 max-w-52 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none data-[state=open]:bg-foreground/[0.06] data-[state=open]:text-foreground"
					>
						{#if currentModel?.icon}
							<span
								aria-hidden="true"
								class="flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5"
							>
								{@render nodeOrText(currentModel.icon)}
							</span>
						{/if}
						<span class="truncate"
							>{#if currentModel}{@render nodeOrText(currentModel.label)}{:else}{t(
									'chooseModel'
								)}{/if}</span
						>
						<span
							aria-hidden="true"
							class="flex shrink-0"
							style="transform: rotate({modelRotate.current}deg);"
						>
							<ChevronDown class="size-3.5" />
						</span>
					</DropdownMenuTrigger>
				</Tooltip>
				<DropdownMenuContent side="top" align="start" sideOffset={8} class="w-56">
					<DropdownMenuRadioGroup value={currentModelValue ?? ''} onValueChange={setModel}>
						{#each models as option (option.value)}
							<DropdownMenuRadioItem
								value={option.value}
								disabled={option.disabled}
								closeOnSelect
								textValue={typeof option.label === 'string' ? option.label : undefined}
							>
								{#if option.icon}
									<span aria-hidden="true" class="flex shrink-0">
										{@render nodeOrText(option.icon)}
									</span>
								{/if}
								<span class="min-w-0 truncate">{@render nodeOrText(option.label)}</span>
							</DropdownMenuRadioItem>
						{/each}
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
		{/if}

		<span class="relative ml-auto flex">
			<Tooltip content={sendTip} side="top">
				<Button
					type={loading ? 'button' : 'submit'}
					size="icon"
					disabled={loading ? !onStop : !canSubmit}
					aria-label={loading ? t('stop') : t('send')}
					onclick={loading ? () => onStop?.() : undefined}
					class={cn(
						'size-8 rounded-full',
						// Nothing to send: a quiet gray chip, not a dimmed primary. It
						// lights up the moment there is a prompt.
						!loading && !canSubmit &&
							'bg-foreground/[0.06] text-muted-foreground disabled:opacity-100'
					)}
				>
					<IconSwap id={loading ? 'stop' : 'send'} icon={sendIcon} class="grid place-items-center" />
				</Button>
			</Tooltip>
			{#if loading}
				<svg
					aria-hidden="true"
					viewBox="0 0 40 40"
					class="prompt-working pointer-events-none absolute -inset-1 size-10 text-primary"
				>
					<circle
						cx="20"
						cy="20"
						r="19"
						fill="none"
						stroke="currentColor"
						stroke-opacity="0.15"
						stroke-width="1.5"
					/>
					<circle
						cx="20"
						cy="20"
						r="19"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
						stroke-dasharray="30 90"
					/>
				</svg>
			{/if}
		</span>
	</div>
</form>

<style>
	.prompt-working {
		animation: beui-prompt-working 1s linear infinite;
	}
	@keyframes beui-prompt-working {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.prompt-working {
			animation: none;
		}
	}
</style>
