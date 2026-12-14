<script lang="ts">
	import { Bot, RotateCcw, User } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import Citations from '$lib/components/agents/citations.svelte';
	import Citation from '$lib/components/agents/citation.svelte';
	import CodeBlock from '$lib/components/agents/code-block.svelte';
	import ImageGeneration, {
		type ImageGenerationStatus
	} from '$lib/components/agents/image-generation.svelte';
	import MessageBubble from '$lib/components/agents/message-bubble.svelte';
	import MessageBubbleCollapsible from '$lib/components/agents/message-bubble-collapsible.svelte';
	import MessageBubbleContent from '$lib/components/agents/message-bubble-content.svelte';
	import MessageAvatar from '$lib/components/agents/message-avatar.svelte';
	import MessageContent from '$lib/components/agents/message-content.svelte';
	import MessageFooter from '$lib/components/agents/message-footer.svelte';
	import MessageGroup from '$lib/components/agents/message-group.svelte';
	import MessageHeader from '$lib/components/agents/message-header.svelte';
	import Message from '$lib/components/agents/message.svelte';
	import MessageTyping from '$lib/components/agents/message-typing.svelte';
	import MessageScroller from '$lib/components/agents/message-scroller.svelte';
	import PromptInput from '$lib/components/agents/prompt-input.svelte';
	import StreamingResponse from '$lib/components/agents/streaming-response.svelte';
	import TodoList, { type TodoItem } from '$lib/components/agents/todo-list.svelte';
	import ToolResult from '$lib/components/agents/tool-result.svelte';
	import ToolResultOutput from '$lib/components/agents/tool-result-output.svelte';
	import type { CitationItem } from '$lib/components/agents/citations.svelte';
	import type { ToolResultStatus } from '$lib/components/agents/tool-result.svelte';
	import { useReducedMotion } from '$lib/hooks/use-reduced-motion.svelte';

	const reduce = useReducedMotion();

	// ---------------------------------------------------------------- chat demo
	// Mirrors React's ChatPreview (Message + MessageBubble + MessageScroller
	// with the navigation rail + PromptInput), seeded with the scroller
	// preview's messages.
	type ChatMessage = {
		id: string;
		from: 'user' | 'assistant';
		content: string;
		animateIn: boolean;
		streaming?: boolean;
	};

	const CHAT_SOURCE: Omit<ChatMessage, 'animateIn' | 'streaming'>[] = [
		{ id: 'scope-question', from: 'user', content: 'What should the first release include?' },
		{
			id: 'scope-answer',
			from: 'assistant',
			content: 'Start with the smallest workflow that still feels complete.'
		},
		{ id: 'states-question', from: 'user', content: 'Include streaming and recovery states too.' },
		{
			id: 'states-answer',
			from: 'assistant',
			content: 'Yes. Those states make the first version feel dependable.'
		},
		{ id: 'evidence-question', from: 'user', content: 'How should we present tool results?' },
		{
			id: 'evidence-answer',
			from: 'assistant',
			content: 'Keep results close to the action that produced them.'
		},
		{ id: 'approval-question', from: 'user', content: 'What about actions that need confirmation?' },
		{
			id: 'approval-answer',
			from: 'assistant',
			content: 'Pause the run, explain the impact, and ask before continuing.'
		},
		{ id: 'summary-question', from: 'user', content: 'Can the transcript stay easy to navigate?' },
		{
			id: 'summary-answer',
			from: 'assistant',
			content: 'Use the rail to jump between turns without losing your place.'
		}
	];
	const CHAT_INITIAL: ChatMessage[] = CHAT_SOURCE.map((message) => ({
		...message,
		animateIn: false
	}));

	const CHAT_REPLY =
		'The viewport follows while you stay at the live edge. Scroll upward while this response streams and it will leave your reading position alone.';

	let chatMessages = $state<ChatMessage[]>(CHAT_INITIAL);
	let chatPending = $state(false);
	let chatLoading = $derived(chatPending || chatMessages.some((m) => m.streaming));
	let chatRun = 0;
	let chatReplyTimer: ReturnType<typeof setTimeout> | undefined;
	let chatStreamTimer: ReturnType<typeof setInterval> | undefined;

	function submitChat(prompt: string) {
		if (chatLoading) return;
		const run = chatRun++;
		const userId = `sent-user-${run}`;
		const assistantId = `sent-assistant-${run}`;
		chatMessages = [
			...chatMessages,
			{ id: userId, from: 'user', content: prompt, animateIn: true },
			{ id: assistantId, from: 'assistant', content: '', animateIn: true, streaming: true }
		];
		chatPending = true;
		chatReplyTimer = setTimeout(
			() => {
				chatPending = false;
				if (reduce.current) {
					chatMessages = chatMessages.map((m) =>
						m.id === assistantId ? { ...m, content: CHAT_REPLY, streaming: false } : m
					);
					return;
				}
				const startedAt = performance.now() + 140;
				chatStreamTimer = setInterval(() => {
					const cursor = Math.min(
						CHAT_REPLY.length,
						Math.floor(((performance.now() - startedAt) / 1000) * 96)
					);
					const content = CHAT_REPLY.slice(0, Math.max(0, cursor));
					chatMessages = chatMessages.map((m) =>
						m.id === assistantId && m.content !== content ? { ...m, content } : m
					);
					if (cursor >= CHAT_REPLY.length) {
						if (chatStreamTimer) clearInterval(chatStreamTimer);
						chatMessages = chatMessages.map((m) =>
							m.id === assistantId ? { ...m, streaming: false } : m
						);
					}
				}, 16);
			},
			reduce.current ? 0 : 420
		);
	}

	function stopChat() {
		if (chatReplyTimer) clearTimeout(chatReplyTimer);
		if (chatStreamTimer) clearInterval(chatStreamTimer);
		chatPending = false;
		chatMessages = chatMessages
			.filter((m) => !(m.streaming && !m.content))
			.map((m) => (m.streaming ? { ...m, streaming: false } : m));
	}

	onDestroy(() => {
		if (chatReplyTimer) clearTimeout(chatReplyTimer);
		if (chatStreamTimer) clearInterval(chatStreamTimer);
	});

	// ------------------------------------------------------------ prompt-input
	const MODELS = [
		{ value: 'gpt-5.2', label: 'GPT-5.2' },
		{ value: 'claude-sonnet-4', label: 'Claude Sonnet 4' },
		{ value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
		{ value: 'grok-4.5', label: 'Grok 4.5' },
		{ value: 'mistral-large-3', label: 'Mistral Large 3' }
	];
	const ACTIONS = [
		{ value: 'image', label: 'Attach image', description: 'Add a screenshot or visual reference.' },
		{ value: 'skill', label: 'Use a skill', description: 'Give the agent a specialized workflow.' },
		{ value: 'context', label: 'Add context', description: 'Include a file with supporting details.' }
	];
	const COMMANDS = [
		{ value: 'review', label: 'Review', description: 'Check the open changes' },
		{ value: 'fix', label: 'Fix', description: 'Repair a failing test' },
		{ value: 'plan', label: 'Plan', description: 'Break the task into steps' },
		{ value: 'summarize', label: 'Summarize', description: 'Shorten the thread' }
	];

	let promptLoading = $state(false);
	let promptSent = $state<string | undefined>(undefined);
	let promptNotice = $state<string | undefined>(undefined);
	let promptTimer: ReturnType<typeof setTimeout> | undefined;

	function submitPrompt(prompt: string) {
		promptSent = undefined;
		promptNotice = undefined;
		promptLoading = true;
		promptTimer = setTimeout(() => {
			promptLoading = false;
			promptSent = prompt;
		}, 900);
	}

	function stopPrompt() {
		if (promptTimer) clearTimeout(promptTimer);
		promptLoading = false;
	}

	// ---------------------------------------------------------------- todo-list
	const TASKS = [
		'Inspect the current data flow',
		'Update the response schema',
		'Add coverage for edge cases',
		'Run checks and prepare the result'
	];
	const TICKS_PER_TASK = 4;
	function itemsAtStep(step: number): TodoItem[] {
		return TASKS.map((title, index) => ({
			id: `task-${index}`,
			title,
			status:
				step >= (index + 1) * TICKS_PER_TASK
					? 'completed'
					: step >= index * TICKS_PER_TASK
						? 'in-progress'
						: 'pending',
			progress:
				step >= index * TICKS_PER_TASK && step < (index + 1) * TICKS_PER_TASK
					? ((step % TICKS_PER_TASK) + 1) * 25
					: undefined,
			detail:
				step >= index * TICKS_PER_TASK && step < (index + 1) * TICKS_PER_TASK
					? `${((step % TICKS_PER_TASK) + 1) * 25}%`
					: undefined
		}));
	}
	let todoStep = $state(0);
	let todoRun = $state(0);
	$effect(() => {
		if (todoStep >= TASKS.length * TICKS_PER_TASK) return;
		const timer = setTimeout(() => (todoStep += 1), 280);
		return () => clearTimeout(timer);
	});
	function replayTodo() {
		todoStep = 0;
		todoRun += 1;
	}

	// ---------------------------------------------------------------- code-block
	const CODE_LINES = [
		'import { generateText } from "ai";',
		'',
		'export async function summarize(input: string) {',
		'  const { text } = await generateText({',
		'    model: "openai/gpt-5",',
		'    prompt: `Summarize this clearly: ${input}`,',
		'  });',
		'',
		'  return {',
		'    text,',
		'    generatedAt: new Date().toISOString(),',
		'  };',
		'}'
	];
	let codeVisible = $state(1);
	let codeRun = $state(0);
	$effect(() => {
		if (codeVisible >= CODE_LINES.length) return;
		const timer = setTimeout(() => (codeVisible += 1), 260);
		return () => clearTimeout(timer);
	});
	function replayCode() {
		codeVisible = 1;
		codeRun += 1;
	}

	// ---------------------------------------------------------------- citations
	const CITATION_ITEMS: CitationItem[] = [
		{
			id: 'motion',
			title: 'Motion documentation',
			domain: 'motion.dev',
			url: 'https://motion.dev/docs/react'
		},
		{
			id: 'wai',
			title: 'WAI accessibility patterns',
			domain: 'w3.org',
			url: 'https://www.w3.org/WAI/ARIA/apg/'
		},
		{
			id: 'guidelines',
			title: 'Motion guidelines',
			domain: 'Design handbook · PDF'
		}
	];
	let citationsVisible = $state(0);
	let citationsRun = $state(0);
	$effect(() => {
		void citationsRun;
		if (reduce.current) {
			citationsVisible = CITATION_ITEMS.length;
			return;
		}
		citationsVisible = 0;
		const timers = CITATION_ITEMS.map((_, index) =>
			setTimeout(() => (citationsVisible = index + 1), 500 + index * 700)
		);
		return () => timers.forEach(clearTimeout);
	});
	function replayCitations() {
		citationsRun += 1;
	}

	// ------------------------------------------------------- streaming-response
	const PIECES = [
		'A streaming response can link directly to ',
		"Motion's React guide",
		' while the rest of the answer continues to arrive.',
		'The same response can preserve useful structure:',
		'Links stay interactive as nearby text streams',
		'Lists keep their spacing and hierarchy',
		'Code remains readable without shifting the response',
		'Set ',
		'aria-busy',
		' while new content is still arriving.',
		'const status = complete ? "ready" : "streaming";'
	] as const;
	const STARTS = PIECES.map((_, index) =>
		PIECES.slice(0, index).reduce((total, piece) => total + piece.length, 0)
	);
	const RESPONSE_LENGTH = PIECES.reduce((total, piece) => total + piece.length, 0);
	const RESPONSE_MARKDOWN = `A streaming response can link directly to [Motion's React guide](https://motion.dev/docs/react) while the rest of the answer continues to arrive.

The same response can preserve useful structure:

- Links stay interactive as nearby text streams
- Lists keep their spacing and hierarchy
- Code remains readable without shifting the response

Set \`aria-busy\` while new content is still arriving.

\`\`\`tsx
const status = complete ? "ready" : "streaming";
\`\`\``;
	const RESPONSE_SOURCES: CitationItem[] = [
		{
			id: 'motion-react',
			title: 'Motion for React',
			domain: 'motion.dev',
			url: 'https://motion.dev/docs/react'
		},
		{
			id: 'aria-busy',
			title: 'ARIA live regions',
			domain: 'developer.mozilla.org',
			url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy'
		},
		{
			id: 'react-rendering',
			title: 'Rendering elements',
			domain: 'react.dev',
			url: 'https://react.dev/learn/conditional-rendering'
		}
	];
	let streamCursor = $state(0);
	let streamComplete = $state(false);
	let streamRun = $state(0);
	function revealPiece(index: number) {
		return PIECES[index].slice(0, Math.max(0, streamCursor - STARTS[index]));
	}
	function pieceStarted(index: number) {
		return streamCursor > STARTS[index];
	}
	$effect(() => {
		void streamRun;
		if (reduce.current) {
			streamCursor = RESPONSE_LENGTH;
			streamComplete = true;
			return;
		}
		streamCursor = 0;
		streamComplete = false;
		const startedAt = performance.now();
		let frame = 0;
		let completionTimer: ReturnType<typeof setTimeout> | undefined;
		const stream = (now: number) => {
			const cursor = Math.min(
				RESPONSE_LENGTH,
				Math.floor(((now - startedAt) / 1000) * 110)
			);
			streamCursor = cursor;
			if (cursor < RESPONSE_LENGTH) frame = requestAnimationFrame(stream);
			else completionTimer = setTimeout(() => (streamComplete = true), 450);
		};
		frame = requestAnimationFrame(stream);
		return () => {
			cancelAnimationFrame(frame);
			if (completionTimer) clearTimeout(completionTimer);
		};
	});
	function replayStream() {
		streamRun += 1;
	}

	// -------------------------------------------------------- image-generation
	let imageStatus = $state<ImageGenerationStatus>('queued');
	let imageRun = $state(0);
	$effect(() => {
		void imageRun;
		if (reduce.current) {
			imageStatus = 'complete';
			return;
		}
		imageStatus = 'queued';
		const timers = [
			setTimeout(() => (imageStatus = 'generating'), 500),
			setTimeout(() => (imageStatus = 'refining'), 3000),
			setTimeout(() => (imageStatus = 'complete'), 5200)
		];
		return () => timers.forEach(clearTimeout);
	});
	function replayImage() {
		imageRun += 1;
	}

	// -------------------------------------------------------------- tool-result
	const TOOL_OUTPUT = [
		'$ bun test tests/a11y.test.tsx',
		'bun test v1.3.14',
		'✓ StreamingResponse complete',
		'✓ ToolApproval pending',
		'✓ Citations expanded',
		'49 pass · 0 fail'
	] as const;
	let toolVisible = $state(0);
	let toolStatus = $state<ToolResultStatus>('running');
	let toolRun = $state(0);
	$effect(() => {
		void toolRun;
		toolVisible = 0;
		toolStatus = 'running';
		const timers = Array.from({ length: TOOL_OUTPUT.length }, (_, index) =>
			setTimeout(() => (toolVisible = index + 1), index * 420 + 180)
		);
		timers.push(setTimeout(() => (toolStatus = 'success'), TOOL_OUTPUT.length * 420 + 480));
		return () => timers.forEach(clearTimeout);
	});
	function replayTool() {
		toolRun += 1;
	}
</script>

<svelte:head><title>Agents A — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Agents A</h1>
<p class="mt-2 text-sm text-neutral-500">
	Message, bubble, scroller, prompt input, todo list, code block, citations, streaming response,
	image generation and tool result — ported from the React agent previews.
</p>

<section class="mt-10">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">
		Message · MessageBubble · MessageScroller · PromptInput
	</h2>
	<div
		class="mt-4 flex h-[440px] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border/70 bg-background"
	>
		<MessageScroller
			busy={chatLoading}
			navigation="rail"
			class="min-h-0 flex-1"
			viewportClass="px-3 py-4"
			contentClass="min-h-full"
		>
			<MessageGroup spacing="default">
				{#each chatMessages as message (message.id)}
					<Message
						id={message.id}
						from={message.from}
						animateIn={message.from === 'user' && message.animateIn}
					>
						<MessageAvatar>
							{#if message.from === 'user'}<User />{:else}<Bot />{/if}
						</MessageAvatar>
						<MessageContent>
							<MessageHeader>
								<span class="font-medium text-foreground/70">
									{message.from === 'user' ? 'You' : 'Assistant'}
								</span>
								<span>{message.streaming ? 'Responding' : 'Now'}</span>
							</MessageHeader>
							<MessageBubble
								variant={message.from === 'user' ? 'solid' : 'ghost'}
								animateIn={message.from === 'assistant' && message.animateIn}
							>
								<MessageBubbleContent>
									{#if message.from === 'assistant'}
										<StreamingResponse
											status={message.streaming ? 'streaming' : 'complete'}
											showActions={false}
											announce={false}
										>
											{#if message.content}{message.content}{:else}<MessageTyping />{/if}
										</StreamingResponse>
									{:else}
										{message.content}
									{/if}
								</MessageBubbleContent>
							</MessageBubble>
							{#if message.from === 'user'}
								<MessageFooter>Sent</MessageFooter>
							{/if}
						</MessageContent>
					</Message>
				{/each}
			</MessageGroup>
		</MessageScroller>

		<div class="shrink-0 border-t border-border/60 p-2">
			<PromptInput
				minRows={1}
				maxRows={1}
				loading={chatLoading}
				onSubmit={submitChat}
				onStop={stopChat}
				placeholder="Send a message…"
				class="border-0 bg-muted shadow-none focus-within:border-transparent"
			/>
		</div>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">
		MessageBubbleCollapsible
	</h2>
	<div class="mt-4 flex h-[410px] w-full max-w-xl items-start px-3 pt-14">
		<Message from="assistant">
			<MessageAvatar><Bot /></MessageAvatar>
			<MessageContent>
				<MessageHeader>
					<span class="font-medium text-foreground/70">Assistant</span>
					<span>Summary</span>
				</MessageHeader>
				<MessageBubble variant="soft" animateIn={false}>
					<MessageBubbleContent class="max-w-[90%]">
						<StreamingResponse status="complete" showActions={false}>
							<MessageBubbleCollapsible collapsedLines={4}>
								<p>
									The release is ready for a focused rollout. The main conversation flow,
									keyboard navigation, error recovery, and reduced-motion behavior are all
									covered.
								</p>
								<p>
									I would keep advanced workflow controls out of this version. They add
									configuration without improving the first-run experience, and the usage
									data from this release will give us a better basis for those decisions.
								</p>
								<p>
									Before publishing, run the accessibility suite once more and verify the
									streaming behavior with a long response on a smaller viewport.
								</p>
							</MessageBubbleCollapsible>
						</StreamingResponse>
					</MessageBubbleContent>
				</MessageBubble>
			</MessageContent>
		</Message>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">PromptInput</h2>
	<div class="mt-4 flex h-[360px] w-full max-w-xl flex-col justify-center">
		<PromptInput
			models={MODELS}
			actions={ACTIONS}
			defaultModel="gpt-5.2"
			defaultValue="Review the current implementation and suggest the next improvement."
			loading={promptLoading}
			onSubmit={submitPrompt}
			onStop={stopPrompt}
			onAction={(action) => {
				const selected = ACTIONS.find((item) => item.value === action);
				promptNotice = selected ? `${selected.label} selected.` : undefined;
				promptSent = undefined;
			}}
			commands={COMMANDS}
			onCommand={(command) => (promptNotice = `Command /${command} added.`)}
		/>
		<div class="h-8 px-2 pt-2 text-xs text-muted-foreground">
			{#if promptSent}
				<p>Prompt sent to the selected model.</p>
			{:else if promptNotice}
				<p>{promptNotice}</p>
			{/if}
		</div>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">TodoList</h2>
	<div class="relative mt-4 h-[330px] w-full max-w-lg">
		{#key todoRun}
			<TodoList items={itemsAtStep(todoStep)} title="Implementation plan" />
		{/key}
		<button
			type="button"
			onclick={replayTodo}
			class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<RotateCcw class="size-3" />
			Replay
		</button>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">CodeBlock</h2>
	<div class="relative mt-4 h-[340px] w-full max-w-xl">
		{#key codeRun}
			<CodeBlock
				filename="summarize.ts"
				language="typescript"
				code={CODE_LINES.slice(0, codeVisible).join('\n')}
				status={codeVisible === CODE_LINES.length ? 'complete' : 'streaming'}
				highlightLines={[4, 5, 6, 7]}
				maxHeight={224}
			/>
		{/key}
		<button
			type="button"
			onclick={replayCode}
			class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<RotateCcw class="size-3" />
			Replay
		</button>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Citations</h2>
	<div class="relative mt-4 h-[410px] w-full max-w-lg">
		{#key citationsRun}
			<div class="space-y-4">
				<p class="text-sm leading-6 text-foreground/90">
					Use layout-aware motion for newly appended results
					<Citation citationId="motion" index={1} idPrefix="preview-source" /> and preserve
					accessible disclosure behavior
					<Citation citationId="wai" index={2} idPrefix="preview-source" /> as the list grows,
					keeping exits shorter than entrances
					<Citation
						citationId="guidelines"
						index={3}
						idPrefix="preview-source"
						label="Citation 3: Motion guidelines"
					/>.
				</p>
				<Citations
					idPrefix="preview-source"
					citations={CITATION_ITEMS.slice(0, citationsVisible)}
					defaultOpen
				/>
			</div>
		{/key}
		<button
			type="button"
			onclick={replayCitations}
			class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<RotateCcw class="size-3" />
			Replay
		</button>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">
		StreamingResponse
	</h2>
	<div class="relative mt-4 h-[500px] w-full max-w-xl">
		{#key streamRun}
			<StreamingResponse
				status={streamComplete ? 'complete' : 'streaming'}
				copyText={RESPONSE_MARKDOWN}
				onRetry={replayStream}
				sources={RESPONSE_SOURCES}
			>
				<p>
					{revealPiece(0)}{#if pieceStarted(1)}<a
							href="https://motion.dev/docs/react"
							target="_blank"
							rel="noreferrer noopener">{revealPiece(1)}</a
						>{/if}{revealPiece(2)}
				</p>
				{#if pieceStarted(3)}
					<p>{revealPiece(3)}</p>
				{/if}
				{#if pieceStarted(4)}
					<ul>
						<li>{revealPiece(4)}</li>
						{#if pieceStarted(5)}<li>{revealPiece(5)}</li>{/if}
						{#if pieceStarted(6)}<li>{revealPiece(6)}</li>{/if}
					</ul>
				{/if}
				{#if pieceStarted(7)}
					<p>
						{revealPiece(7)}{#if pieceStarted(8)}<code>{revealPiece(8)}</code>{/if}{revealPiece(
							9
						)}
					</p>
				{/if}
				{#if pieceStarted(10)}
					<pre><code>{revealPiece(10)}</code></pre>
				{/if}
			</StreamingResponse>
		{/key}
		<button
			type="button"
			onclick={replayStream}
			class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<RotateCcw class="size-3" />
			Replay
		</button>
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">
		ImageGeneration
	</h2>
	<div class="mt-4 w-full max-w-xl">
		{#key imageRun}
			<div class="flex w-full flex-col items-center">
				<ImageGeneration
					label="A quiet mountain landscape at sunset"
					prompt="a quiet mountain landscape at sunset"
					resolution="1024 × 1024"
					status={imageStatus}
					onRetry={replayImage}
				>
					<svg
						viewBox="0 0 800 600"
						aria-hidden="true"
						class="size-full"
						preserveAspectRatio="xMidYMid slice"
					>
						<defs>
							<linearGradient id="image-sky" x1="0" y1="0" x2="1" y2="1">
								<stop offset="0" stop-color="#191b33" />
								<stop offset="0.48" stop-color="#60538d" />
								<stop offset="1" stop-color="#e59b7b" />
							</linearGradient>
							<linearGradient id="image-ground" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0" stop-color="#314946" />
								<stop offset="1" stop-color="#101817" />
							</linearGradient>
							<radialGradient id="image-glow">
								<stop offset="0" stop-color="#ffe6b2" stop-opacity="0.95" />
								<stop offset="1" stop-color="#efb47e" stop-opacity="0" />
							</radialGradient>
						</defs>
						<rect width="800" height="600" fill="url(#image-sky)" />
						<circle cx="570" cy="210" r="150" fill="url(#image-glow)" />
						<circle cx="570" cy="210" r="54" fill="#ffe5ad" />
						<path
							d="M0 395 120 314l92 54 132-143 116 126 78-66 92 88 170-61v288H0Z"
							fill="#283d43"
							opacity="0.9"
						/>
						<path
							d="M0 432 118 376l99 73 115-97 107 92 112-52 108 68 141-48v188H0Z"
							fill="url(#image-ground)"
						/>
						<path
							d="M0 505c116-44 190-32 280 6 103 44 212 47 330-7 68-31 126-37 190-28v124H0Z"
							fill="#13201f"
						/>
						<g fill="#c9d7c3" opacity="0.65">
							<circle cx="108" cy="142" r="2" />
							<circle cx="168" cy="102" r="1.5" />
							<circle cx="248" cy="154" r="2" />
							<circle cx="332" cy="84" r="1.5" />
							<circle cx="414" cy="138" r="2" />
						</g>
					</svg>
				</ImageGeneration>
				<button
					type="button"
					onclick={replayImage}
					class="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					<RotateCcw aria-hidden="true" class="size-4" />
					Replay
				</button>
			</div>
		{/key}
	</div>
</section>

<section class="mt-12">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">ToolResult</h2>
	<div class="relative mt-4 h-[330px] w-full max-w-lg">
		{#key toolRun}
			<ToolResult
				tool="terminal.run"
				title={toolStatus === 'running' ? 'Running accessibility tests' : 'Tests passed'}
				kind="terminal"
				status={toolStatus}
				meta={toolStatus === 'success' ? '2.9s' : undefined}
				copyText={TOOL_OUTPUT.slice(0, toolVisible).join('\n')}
				onRetry={replayTool}
				maxHeight={150}
			>
				<ToolResultOutput code={TOOL_OUTPUT.slice(0, toolVisible).join('\n')} />
			</ToolResult>
		{/key}
		<button
			type="button"
			onclick={replayTool}
			class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<RotateCcw class="size-3" />
			Replay
		</button>
	</div>
</section>
