<script lang="ts">
	const SLUGS = new Set(['agent-activity','agent-code','approval-card','chat-app','context-meter','file-diff','image-generation','loading-states','message','message-scroller','tool-approval','voice-note','voice-orb','ai-sidebar']);
	let { slug, matched = $bindable(SLUGS.has(slug)) }: { slug: string; matched?: boolean } = $props();
	$effect(() => { matched = SLUGS.has(slug); });

	import { Bot, User } from 'lucide-svelte';
	import AgentActivity from '$lib/components/agents/agent-activity/index.svelte';
	import type { AgentActivityItem } from '$lib/components/agents/agent-activity/index.svelte';
	import AgentCode from '$lib/components/agents/agent-code.svelte';
	import ApprovalCard from '$lib/components/agents/approval-card/index.svelte';
	import ChatApp from '$lib/components/agents/chat-app.svelte';
	import ContextMeter, { type ContextSegment } from '$lib/components/agents/context-meter.svelte';
	import FileDiff, { type FileDiffLine } from '$lib/components/agents/file-diff.svelte';
	import ImageGeneration from '$lib/components/agents/image-generation.svelte';
	import AgentProgress from '$lib/components/agents/loading-states/agent-progress.svelte';
	import ReasoningText from '$lib/components/agents/loading-states/reasoning-text.svelte';
	import ThinkingShimmer from '$lib/components/agents/loading-states/thinking-shimmer.svelte';
	import Message from '$lib/components/agents/message.svelte';
	import MessageAvatar from '$lib/components/agents/message-avatar.svelte';
	import MessageBubble from '$lib/components/agents/message-bubble.svelte';
	import MessageBubbleContent from '$lib/components/agents/message-bubble-content.svelte';
	import MessageContent from '$lib/components/agents/message-content.svelte';
	import MessageFooter from '$lib/components/agents/message-footer.svelte';
	import MessageGroup from '$lib/components/agents/message-group.svelte';
	import MessageHeader from '$lib/components/agents/message-header.svelte';
	import MessageScroller from '$lib/components/agents/message-scroller.svelte';
	import ToolApproval from '$lib/components/agents/tool-approval.svelte';
	import ToolApprovalCode from '$lib/components/agents/tool-approval-code.svelte';
	import VoiceNote from '$lib/components/agents/voice-note.svelte';
	import VoiceOrb from '$lib/components/agents/voice-orb.svelte';
	import AISidebar from '$lib/components/agents/ai-sidebar.svelte';
	import type { SidebarResource } from '$lib/components/agents/ai-sidebar.svelte';
	import { useReducedMotion } from '$lib/hooks/use-reduced-motion.svelte';

	const reduce = useReducedMotion();

	// agent-activity: the playground's final frame, shown complete.
	const ACTIVITY_ITEMS: AgentActivityItem[] = [
		{ id: 'brief', type: 'step', label: 'Reading the launch brief', status: 'complete' },
		{
			id: 'search',
			type: 'search',
			query: 'independent coffee roasters in Portland',
			results: [
				{ id: 'heart', title: 'Heart Coffee', domain: 'heartroasters.com' },
				{ id: 'coava', title: 'Coava Coffee', domain: 'coavacoffee.com' },
				{ id: 'upper-left', title: 'Upper Left Roasters', domain: 'upperleftroasters.com' }
			],
			moreCount: 5
		},
		{ id: 'read', type: 'tool', action: 'read', target: 'campaign-notes.md' },
		{
			id: 'edit',
			type: 'tool',
			action: 'edit',
			target: 'launch-plan.ts',
			additions: 42,
			deletions: 8
		},
		{ id: 'run', type: 'tool', action: 'run', target: 'bun test launch' },
		{
			id: 'verify',
			type: 'step',
			label: 'Checking the final campaign plan',
			status: 'complete'
		}
	];

	// agent-code: the code-block sample from the playground, complete.
	const AGENT_CODE = [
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
	].join('\n');

	// context-meter: playground segments at the initial message count.
	let meterMessages = $state(84_000);
	const meterSegments: ContextSegment[] = $derived([
		{ key: 'system', label: 'System prompt', tokens: 6_200 },
		{ key: 'tools', label: 'Tools', tokens: 14_800 },
		{ key: 'files', label: 'Files', tokens: 38_500 },
		{ key: 'messages', label: 'Messages', tokens: meterMessages }
	]);

	// file-diff: all playground lines, complete.
	const DIFF_LINES: FileDiffLine[] = [
		{ id: '1', oldLine: 18, newLine: 18, content: 'export async function runTask() {' },
		{ id: '2', type: 'removed', oldLine: 19, content: '  return execute(task);' },
		{
			id: '3',
			type: 'added',
			newLine: 19,
			content: '  const result = await execute(task);'
		},
		{ id: '4', type: 'added', newLine: 20, content: '  return normalize(result);' },
		{ id: '5', oldLine: 20, newLine: 21, content: '}' }
	];

	// message-scroller / message: static conversation turns.
	const TURNS: Array<{ id: string; from: 'user' | 'assistant'; content: string }> = [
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
		}
	];

	// voice-orb / voice-note: simulated level (no microphone), as in the playground.
	let orbActivity = $state(0);
	let noteLevel = $state(0.3);
	let noteStatus = $state('');
	$effect(() => {
		if (slug !== 'voice-orb' && slug !== 'voice-note') return;
		let raf = 0;
		const loop = (time: number) => {
			const t = time / 1000;
			if (reduce.current) {
				orbActivity = 0;
				noteLevel = 0.3;
			} else {
				const phrase = Math.max(0, Math.sin(t * 0.85));
				const syllable = Math.max(0, Math.sin(t * 9.3 + Math.sin(t * 2.1)));
				orbActivity = phrase * (0.12 + syllable ** 2 * 0.72);
				const phrase2 = 0.55 + 0.45 * Math.sin(t * 0.9);
				const syllable2 = Math.max(0, Math.sin(t * 8.7 + Math.sin(t * 2.3)));
				noteLevel = 0.1 + phrase2 * (0.18 + syllable2 ** 2 * 0.72);
			}
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});

	// ai-sidebar: trimmed playground resources so the list fits the frame.
	const resources: SidebarResource[] = [
		{ id: 'design-system', label: 'Design system', kind: 'project' },
		{ id: 'client-portal', label: 'Client portal', kind: 'project' },
		{
			id: 'platform',
			label: 'Platform',
			kind: 'project',
			children: [
				{ id: 'api', label: 'API migration', kind: 'file' },
				{ id: 'billing', label: 'Billing states', kind: 'file' },
				{ id: 'docs', label: 'Read platform docs', kind: 'bookmark' }
			]
		},
		{ id: 'mobile-app', label: 'Mobile app', kind: 'project' },
		{
			id: 'agent-workspace',
			label: 'Agent workspace',
			kind: 'project',
			children: [
				{
					id: 'resource-review',
					label: 'Review resource sidebar interaction details',
					kind: 'file'
				},
				{ id: 'release-offer', label: 'Prepare release announcement', kind: 'file' },
				{ id: 'haptics', label: 'Explore interaction feedback', kind: 'bookmark' }
			]
		},
		{ id: 'release-notes', label: 'Release notes', kind: 'file' }
	];
	let sidebarItems = $state<SidebarResource[]>(resources);
	let sidebarActive = $state<string | null>('resource-review');
</script>

{#snippet commandCode()}
	<ToolApprovalCode code="bun test tests/a11y.test.tsx" language="bash" />
{/snippet}

{#if slug === 'agent-activity'}
	<div class="w-full max-w-xl">
		<AgentActivity
			items={ACTIVITY_ITEMS}
			status="complete"
			duration={5.1}
			defaultOpen
			collapseOnComplete={false}
			maxHeight={220}
		/>
	</div>
{:else if slug === 'agent-code'}
	<div class="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card">
		<AgentCode code={AGENT_CODE} language="typescript" class="p-4" />
	</div>
{:else if slug === 'approval-card'}
	<div class="w-full max-w-lg">
		<ApprovalCard
			title="Publish the component update?"
			description="The agent has prepared the release and is waiting for your decision."
			status="approved"
			result="Publishing was approved."
		>
			<dl class="grid gap-1 text-xs">
				<div class="flex items-center justify-between gap-4 py-1">
					<dt class="text-muted-foreground">Release</dt>
					<dd class="font-mono text-foreground/80">approval-card</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-1">
					<dt class="text-muted-foreground">Checks</dt>
					<dd class="text-foreground/80">4 passed</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-1">
					<dt class="text-muted-foreground">Visibility</dt>
					<dd class="text-foreground/80">Public registry</dd>
				</div>
			</dl>
		</ApprovalCard>
	</div>
{:else if slug === 'chat-app'}
	<div class="h-[480px] w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-background">
		<ChatApp class="h-[480px]">
			<div class="w-64 shrink-0 border-r border-border bg-background p-4">
				<p class="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
					Workspace
				</p>
				<p class="mt-2 text-sm font-medium">Agent workspace</p>
				<p class="mt-1 text-xs text-muted-foreground">
					Resize the browser (or this panel's container) below 600px and the sidebar folds
					away.
				</p>
			</div>
			<div class="min-w-0 flex-1 overflow-y-auto p-6">
				<p class="text-xs text-muted-foreground">Conversation</p>
				<p class="mt-2 max-w-xl text-sm">
					The chat app shell reserves the sidebar's room while it folds, so the conversation
					pane never jumps.
				</p>
			</div>
		</ChatApp>
	</div>
{:else if slug === 'context-meter'}
	<div class="flex w-full max-w-xl items-start">
		<ContextMeter
			segments={meterSegments}
			limit={200_000}
			onCompact={() => (meterMessages = 9_000)}
		/>
	</div>
{:else if slug === 'file-diff'}
	<div class="w-full max-w-lg">
		<FileDiff
			file="src/runner.ts"
			lines={DIFF_LINES}
			status="complete"
			collapseOnComplete={false}
			copyText={DIFF_LINES.map((line) => line.content).join('\n')}
			maxHeight={180}
		/>
	</div>
{:else if slug === 'image-generation'}
	<div class="flex w-full max-w-xl flex-col items-center">
		<ImageGeneration
			label="A quiet mountain landscape at sunset"
			prompt="a quiet mountain landscape at sunset"
			resolution="1024 × 1024"
			status="complete"
			size="fluid"
		>
			<svg
				viewBox="0 0 800 600"
				aria-hidden="true"
				class="size-full"
				preserveAspectRatio="xMidYMid slice"
			>
				<defs>
					<linearGradient id="preview-agent-sky" x1="0" y1="0" x2="1" y2="1">
						<stop offset="0" stop-color="#191b33" />
						<stop offset="0.48" stop-color="#60538d" />
						<stop offset="1" stop-color="#e59b7b" />
					</linearGradient>
					<linearGradient id="preview-agent-ground" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stop-color="#314946" />
						<stop offset="1" stop-color="#101817" />
					</linearGradient>
					<radialGradient id="preview-agent-glow">
						<stop offset="0" stop-color="#ffe6b2" stop-opacity="0.95" />
						<stop offset="1" stop-color="#efb47e" stop-opacity="0" />
					</radialGradient>
				</defs>
				<rect width="800" height="600" fill="url(#preview-agent-sky)" />
				<circle cx="570" cy="210" r="150" fill="url(#preview-agent-glow)" />
				<circle cx="570" cy="210" r="54" fill="#ffe5ad" />
				<path
					d="M0 395 120 314l92 54 132-143 116 126 78-66 92 88 170-61v288H0Z"
					fill="#283d43"
					opacity="0.9"
				/>
				<path
					d="M0 432 118 376l99 73 115-97 107 92 112-52 108 68 141-48v188H0Z"
					fill="url(#preview-agent-ground)"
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
	</div>
{:else if slug === 'loading-states'}
	<div class="flex w-full max-w-xl flex-col gap-8">
		<ThinkingShimmer class="text-lg" duration={1.8}>Thinking…</ThinkingShimmer>
		<AgentProgress label="Churning" elapsedSeconds={151.6} class="text-base" />
		<div class="grid w-full max-w-sm gap-7">
			<div class="grid gap-2">
				<span
					class="text-[11px] font-medium tracking-wider text-muted-foreground/60 uppercase"
				>
					Cascade
				</span>
				<ReasoningText
					variant="cascade"
					phrases={[
						'Thinking',
						'Reading the request',
						'Working through the details',
						'Preparing the answer'
					]}
					class="text-base"
				/>
			</div>
			<div class="grid gap-2">
				<span
					class="text-[11px] font-medium tracking-wider text-muted-foreground/60 uppercase"
				>
					Swap
				</span>
				<ReasoningText
					variant="swap"
					phrases={[
						'Thinking',
						'Reading the request',
						'Working through the details',
						'Preparing the answer'
					]}
					class="text-base"
				/>
			</div>
		</div>
	</div>
{:else if slug === 'message'}
	<div class="w-full max-w-xl">
		<MessageGroup spacing="default">
			<Message from="user">
				<MessageAvatar><User /></MessageAvatar>
				<MessageContent>
					<MessageHeader>
						<span class="font-medium text-foreground/70">You</span>
						<span>Now</span>
					</MessageHeader>
					<MessageBubble variant="solid">
						<MessageBubbleContent>What should the first release include?</MessageBubbleContent>
					</MessageBubble>
					<MessageFooter>Sent</MessageFooter>
				</MessageContent>
			</Message>
			<Message from="assistant">
				<MessageAvatar><Bot /></MessageAvatar>
				<MessageContent>
					<MessageHeader>
						<span class="font-medium text-foreground/70">Assistant</span>
						<span>Now</span>
					</MessageHeader>
					<MessageBubble variant="ghost">
						<MessageBubbleContent>
							Start with the smallest workflow that still feels complete.
						</MessageBubbleContent>
					</MessageBubble>
				</MessageContent>
			</Message>
		</MessageGroup>
	</div>
{:else if slug === 'message-scroller'}
	<div
		class="flex h-[360px] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border/70 bg-background"
	>
		<MessageScroller
			navigation="rail"
			class="min-h-0 flex-1"
			viewportClass="px-3 py-4"
			contentClass="min-h-full"
		>
			<MessageGroup spacing="default">
				{#each TURNS as message (message.id)}
					<Message id={message.id} from={message.from}>
						<MessageAvatar>
							{#if message.from === 'user'}<User />{:else}<Bot />{/if}
						</MessageAvatar>
						<MessageContent>
							<MessageHeader>
								<span class="font-medium text-foreground/70">
									{message.from === 'user' ? 'You' : 'Assistant'}
								</span>
								<span>Now</span>
							</MessageHeader>
							<MessageBubble variant={message.from === 'user' ? 'solid' : 'ghost'}>
								<MessageBubbleContent>{message.content}</MessageBubbleContent>
							</MessageBubble>
							{#if message.from === 'user'}
								<MessageFooter>Sent</MessageFooter>
							{/if}
						</MessageContent>
					</Message>
				{/each}
			</MessageGroup>
		</MessageScroller>
	</div>
{:else if slug === 'tool-approval'}
	<div class="w-full max-w-lg">
		<ToolApproval
			tool="terminal.run"
			title="Terminal access"
			description="The agent wants to run the project test suite in the current workspace."
			status="complete"
			defaultOpen
			parameters={[
				{ id: 'command', label: 'Command', value: commandCode },
				{ id: 'directory', label: 'Directory', value: 'ui-components' }
			]}
		/>
	</div>
{:else if slug === 'voice-note'}
	<div class="flex w-full max-w-sm flex-col items-center gap-3">
		<VoiceNote
			level={noteLevel}
			onRecordStart={() => (noteStatus = '')}
			onDiscard={() => (noteStatus = 'Recording discarded.')}
			onSend={(ms) =>
				(noteStatus = `Sent a ${Math.max(1, Math.round(ms / 1000))}s voice note.`)}
		/>
		<p class="h-4 text-xs text-muted-foreground">{noteStatus}</p>
	</div>
{:else if slug === 'voice-orb'}
	<div class="flex w-full justify-center">
		<VoiceOrb activity={orbActivity} aria-label="Voice visualization" class="w-64 sm:w-72" />
	</div>
{:else if slug === 'ai-sidebar'}
	<div
		class="h-[480px] w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-background p-2"
	>
		<AISidebar
			bind:items={sidebarItems}
			bind:activeId={sidebarActive}
			defaultExpandedIds={['platform', 'agent-workspace']}
		/>
	</div>
{/if}
