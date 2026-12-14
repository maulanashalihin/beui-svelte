<script lang="ts">
	import { Plus, RotateCcw } from 'lucide-svelte';
	import VoiceOrb from '$lib/components/agents/voice-orb.svelte';
	import VoiceNote from '$lib/components/agents/voice-note.svelte';
	import ContextMeter, { type ContextSegment } from '$lib/components/agents/context-meter.svelte';
	import ApprovalCard from '$lib/components/agents/approval-card/index.svelte';
	import type {
		ApprovalCardQuestion,
		ApprovalCardStatus
	} from '$lib/components/agents/approval-card/index.svelte';
	import ToolApproval, { type ToolApprovalStatus } from '$lib/components/agents/tool-approval.svelte';
	import ToolApprovalCode from '$lib/components/agents/tool-approval-code.svelte';
	import FileDiff, { type FileDiffLine } from '$lib/components/agents/file-diff.svelte';
	import AgentActivity from '$lib/components/agents/agent-activity/index.svelte';
	import type { AgentActivityItem } from '$lib/components/agents/agent-activity/index.svelte';
	import ThinkingShimmer from '$lib/components/agents/loading-states/thinking-shimmer.svelte';
	import AgentProgress from '$lib/components/agents/loading-states/agent-progress.svelte';
	import ReasoningText from '$lib/components/agents/loading-states/reasoning-text.svelte';
	import AISidebar from '$lib/components/agents/ai-sidebar.svelte';
	import type { SidebarResource } from '$lib/components/agents/ai-sidebar.svelte';
	import ChatApp from '$lib/components/agents/chat-app.svelte';
	import { useReducedMotion } from '$lib/hooks/use-reduced-motion.svelte';

	const reduce = useReducedMotion();

	// Simulated voice activity (no microphone), like the React previews.
	let orbActivity = $state(0);
	let noteLevel = $state(0);
	$effect(() => {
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

	let noteStatus = $state('');

	// Context meter demo.
	const LIMIT = 200_000;
	const FIXED = { system: 6_200, tools: 14_800, files: 38_500 };
	const ROOM = LIMIT - FIXED.system - FIXED.tools - FIXED.files;
	const MESSAGE = 18_000;
	let meterMessages = $state(84_000);
	let compacting = $state(false);
	let compactTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(compactTimer));
	const meterSegments: ContextSegment[] = $derived([
		{ key: 'system', label: 'System prompt', tokens: FIXED.system },
		{ key: 'tools', label: 'Tools', tokens: FIXED.tools },
		{ key: 'files', label: 'Files', tokens: FIXED.files },
		{ key: 'messages', label: 'Messages', tokens: meterMessages }
	]);
	function compact() {
		compacting = true;
		clearTimeout(compactTimer);
		compactTimer = setTimeout(() => {
			meterMessages = 9_000;
			compacting = false;
		}, 900);
	}

	// Tool approval demo.
	let toolStatus = $state<ToolApprovalStatus>('pending');
	let detailsOpen = $state(true);
	let toolTimers: ReturnType<typeof setTimeout>[] = [];
	$effect(
		() => () =>
			toolTimers.forEach((timer) => clearTimeout(timer))
	);
	function clearToolTimers() {
		toolTimers.forEach((timer) => clearTimeout(timer));
		toolTimers = [];
	}
	function approveTool() {
		clearToolTimers();
		toolStatus = 'approving';
		toolTimers = [
			setTimeout(() => (toolStatus = 'approved'), 600),
			setTimeout(() => (toolStatus = 'running'), 1150),
			setTimeout(() => (toolStatus = 'complete'), 2200)
		];
	}
	function replayTool() {
		clearToolTimers();
		toolStatus = 'pending';
		detailsOpen = true;
	}

	// File diff demo.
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
	let diffRun = $state(0);
	let diffVisible = $state(0);
	let diffComplete = $state(false);
	$effect(() => {
		void diffRun;
		diffVisible = 0;
		diffComplete = false;
		const timers = DIFF_LINES.map((_, i) =>
			setTimeout(() => (diffVisible = i + 1), 360 * (i + 1))
		);
		timers.push(
			setTimeout(() => (diffComplete = true), 360 * (DIFF_LINES.length + 1))
		);
		return () => timers.forEach((timer) => clearTimeout(timer));
	});

	// Approval card: review flow.
	let reviewStatus = $state<ApprovalCardStatus>('pending');
	let reviewRun = $state(0);
	let reviewTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(reviewTimer));
	function finishReview(next: ApprovalCardStatus) {
		reviewStatus = 'submitting';
		reviewTimer = setTimeout(() => (reviewStatus = next), 700);
	}

	// Approval card: question flow.
	const QUESTIONS: ApprovalCardQuestion[] = [
		{
			id: 'scope',
			title: 'How focused should the first release be?',
			options: [
				{
					value: 'focused',
					label: 'A focused starter set',
					description: 'Ship a few polished pieces first.'
				},
				{
					value: 'broad',
					label: 'A broader collection',
					description: 'Cover more ground with lighter depth.'
				},
				{
					value: 'flagship',
					label: 'One flagship experience',
					description: 'Pour everything into a single showcase.'
				}
			],
			allowCustom: true,
			customPlaceholder: 'Describe another scope…'
		},
		{
			id: 'checks',
			title: 'Which checks should block publishing?',
			description:
				'Select every check the agent must pass before it can continue.',
			multiple: true,
			options: [
				{ value: 'types', label: 'Type safety' },
				{ value: 'accessibility', label: 'Accessibility' },
				{ value: 'registry', label: 'Registry validation' }
			]
		},
		{
			id: 'preserve',
			title: 'Anything the agent should preserve?',
			allowCustom: true,
			customPlaceholder: 'Add a final constraint…'
		}
	];
	let questionStatus = $state<ApprovalCardStatus>('pending');
	let questionRun = $state(0);
	let questionTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(questionTimer));
	function submitQuestions() {
		questionStatus = 'submitting';
		questionTimer = setTimeout(() => (questionStatus = 'answered'), 750);
	}

	// Agent activity demo.
	const ACTIVE_BRIEF: AgentActivityItem = {
		id: 'brief',
		type: 'step',
		label: 'Reading the launch brief',
		status: 'active'
	};
	const COMPLETE_BRIEF: AgentActivityItem = { ...ACTIVE_BRIEF, status: 'complete' };
	const PENDING_SEARCH: AgentActivityItem = {
		id: 'search',
		type: 'search',
		query: 'independent coffee roasters in Portland',
		results: []
	};
	const COMPLETE_SEARCH: AgentActivityItem = {
		...PENDING_SEARCH,
		results: [
			{ id: 'heart', title: 'Heart Coffee', domain: 'heartroasters.com' },
			{ id: 'coava', title: 'Coava Coffee', domain: 'coavacoffee.com' },
			{
				id: 'upper-left',
				title: 'Upper Left Roasters',
				domain: 'upperleftroasters.com'
			}
		],
		moreCount: 5
	};
	const READ_TOOL: AgentActivityItem = {
		id: 'read',
		type: 'tool',
		action: 'read',
		target: 'campaign-notes.md'
	};
	const ACTIVITY_FRAMES: AgentActivityItem[][] = [
		[ACTIVE_BRIEF],
		[COMPLETE_BRIEF, PENDING_SEARCH],
		[COMPLETE_BRIEF, COMPLETE_SEARCH],
		[COMPLETE_BRIEF, COMPLETE_SEARCH, READ_TOOL],
		[
			COMPLETE_BRIEF,
			COMPLETE_SEARCH,
			READ_TOOL,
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
		]
	];
	let activityRun = $state(0);
	let activityFrame = $state(0);
	let activityComplete = $state(false);
	$effect(() => {
		void activityRun;
		if (reduce.current) {
			activityFrame = ACTIVITY_FRAMES.length - 1;
			activityComplete = true;
			return;
		}
		activityFrame = 0;
		activityComplete = false;
		const timers = ACTIVITY_FRAMES.slice(1).map((_, i) =>
			setTimeout(() => (activityFrame = i + 1), 850 + i * 1050)
		);
		const finalFrameAt = 850 + (ACTIVITY_FRAMES.length - 2) * 1050;
		timers.push(setTimeout(() => (activityComplete = true), finalFrameAt + 900));
		return () => timers.forEach((timer) => clearTimeout(timer));
	});

	// AI sidebar demo.
	const resources: SidebarResource[] = [
		{ id: 'design-system', label: 'Design system', kind: 'project' },
		{ id: 'client-portal', label: 'Client portal', kind: 'project' },
		{ id: 'marketing-site', label: 'Marketing website', kind: 'project' },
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
		{ id: 'research-lab', label: 'Research lab', kind: 'folder' },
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
				{ id: 'haptics', label: 'Explore interaction feedback', kind: 'bookmark' },
				{ id: 'promotion', label: 'Plan launch distribution', kind: 'file' },
				{
					id: 'motion-research',
					label: 'Research motion implementation patterns',
					kind: 'bookmark'
				}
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

{#snippet replayButton(run: () => void)}
	<button
		type="button"
		onclick={run}
		class="absolute bottom-0 left-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
	>
		<RotateCcw class="size-3" />
		Replay
	</button>
{/snippet}

<svelte:head><title>Agents (batch B) — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Agents — batch B</h1>
<p class="mt-2 text-sm text-neutral-500">
	Voice orb/note, context meter, approvals, file diff, agent activity, loading
	states, AI sidebar and the chat app shell.
</p>

<div class="mt-12 flex flex-col gap-16">
	<section>
		<h2 class="text-lg font-medium">VoiceOrb</h2>
		<div class="mt-4 flex justify-center">
			<VoiceOrb activity={orbActivity} aria-label="Voice visualization" class="w-64 sm:w-72" />
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">VoiceNote</h2>
		<div class="mt-4 flex w-full max-w-sm flex-col items-center gap-3">
			<VoiceNote
				level={noteLevel}
				onRecordStart={() => (noteStatus = '')}
				onDiscard={() => (noteStatus = 'Recording discarded.')}
				onSend={(ms) =>
					(noteStatus = `Sent a ${Math.max(1, Math.round(ms / 1000))}s voice note.`)}
			/>
			<p class="h-4 text-xs text-muted-foreground">{noteStatus}</p>
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">ContextMeter</h2>
		<div class="mt-4 flex min-h-72 items-end gap-2">
			<ContextMeter
				segments={meterSegments}
				limit={LIMIT}
				onCompact={compact}
				{compacting}
			/>
			<button
				type="button"
				disabled={meterMessages >= ROOM}
				onclick={() =>
					(meterMessages = Math.min(meterMessages + MESSAGE, ROOM))}
				class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
			>
				<Plus class="size-3.5" aria-hidden="true" />
				Add message
			</button>
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">ToolApproval</h2>
		<div class="relative mt-4 h-[360px] w-full max-w-lg">
			<ToolApproval
				tool="terminal.run"
				title={toolStatus === 'pending' ? 'Allow this tool to run?' : 'Terminal access'}
				description="The agent wants to run the project test suite in the current workspace."
				status={toolStatus}
				bind:open={detailsOpen}
				parameters={[
					{ id: 'command', label: 'Command', value: commandCode },
					{ id: 'directory', label: 'Directory', value: 'ui-components' }
				]}
				onApprove={approveTool}
				onAlwaysAllow={approveTool}
				onDeny={() => {
					clearToolTimers();
					toolStatus = 'denied';
				}}
			/>
			{@render replayButton(replayTool)}
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">FileDiff</h2>
		<div class="relative mt-4 h-[300px] w-full max-w-lg">
			{#key diffRun}
				<FileDiff
					file="src/runner.ts"
					lines={DIFF_LINES.slice(0, diffVisible)}
					status={diffComplete ? 'complete' : 'streaming'}
					copyText={DIFF_LINES.map((line) => line.content).join('\n')}
					maxHeight={150}
				/>
			{/key}
			{@render replayButton(() => diffRun++)}
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">ApprovalCard — review</h2>
		<div class="relative mt-4 h-[360px] w-full max-w-lg">
			{#key reviewRun}
				<ApprovalCard
					title="Publish the component update?"
					description="The agent has prepared the release and is waiting for your decision."
					status={reviewStatus}
					onApprove={() => finishReview('approved')}
					onRequestChanges={() => finishReview('changes-requested')}
					onReject={() => finishReview('rejected')}
					result={reviewStatus === 'approved'
						? 'Publishing was approved.'
						: reviewStatus === 'changes-requested'
							? 'The agent will wait for revision notes.'
							: 'Publishing was declined.'}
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
			{/key}
			{@render replayButton(() => {
				reviewRun++;
				reviewStatus = 'pending';
			})}
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">ApprovalCard — questions</h2>
		<div class="relative mt-4 h-[470px] w-full max-w-lg">
			{#key questionRun}
				<ApprovalCard
					questions={QUESTIONS}
					status={questionStatus}
					onSubmit={submitQuestions}
					result="Three responses sent to the agent."
				/>
			{/key}
			{@render replayButton(() => {
				questionRun++;
				questionStatus = 'pending';
			})}
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">AgentActivity</h2>
		<div class="relative mt-4 h-[330px] w-full max-w-xl">
			{#key activityRun}
				<AgentActivity
					items={ACTIVITY_FRAMES[activityFrame] ?? []}
					status={activityComplete ? 'complete' : 'working'}
					duration={5.1}
					defaultOpen={reduce.current}
					collapseOnComplete={!reduce.current}
					maxHeight={220}
				/>
			{/key}
			{@render replayButton(() => activityRun++)}
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">Loading states</h2>
		<div class="mt-4 flex flex-col gap-8">
			<ThinkingShimmer class="text-lg" duration={1.8}>Thinking…</ThinkingShimmer>
			<AgentProgress label="Churning" initialSeconds={151.6} class="text-base" />
			<div class="grid w-full max-w-sm gap-7">
				<div class="grid gap-2">
					<span
						class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/60"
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
						class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/60"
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
				<div class="grid gap-2">
					<span
						class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/60"
					>
						Scramble
					</span>
					<ReasoningText
						variant="scramble"
						phrases={['Thinking', 'Searching', 'Reasoning', 'Composing']}
						class="text-base"
					/>
				</div>
			</div>
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">AISidebar</h2>
		<div
			class="mt-4 h-[420px] w-full max-w-sm overflow-y-auto rounded-2xl border border-border bg-background p-2"
		>
			<AISidebar
				bind:items={sidebarItems}
				bind:activeId={sidebarActive}
				defaultExpandedIds={['platform', 'agent-workspace']}
				onMove={async () => {
					await new Promise((resolve) => setTimeout(resolve, 450));
				}}
			/>
		</div>
	</section>

	<section>
		<h2 class="text-lg font-medium">ChatApp</h2>
		<div class="mt-4 w-full max-w-3xl">
			<ChatApp class="h-[420px]">
				<div class="w-64 shrink-0 border-r border-border bg-background p-4">
					<p class="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
						Workspace
					</p>
					<p class="mt-2 text-sm font-medium">Agent workspace</p>
					<p class="mt-1 text-xs text-muted-foreground">
						Resize the browser (or this panel's container) below 600px and the
						sidebar folds away.
					</p>
				</div>
				<div class="min-w-0 flex-1 overflow-y-auto p-6">
					<p class="text-xs text-muted-foreground">Conversation</p>
					<p class="mt-2 max-w-xl text-sm">
						The chat app shell reserves the sidebar's room while it folds, so
						the conversation pane never jumps.
					</p>
				</div>
			</ChatApp>
		</div>
	</section>
</div>
