<script lang="ts">
	import ClickBurst from '$lib/components/motion/click-burst.svelte';
	import { confetti } from '$lib/components/motion/confetti.svelte';
	import MessageStatus, {
		type MessageStatusValue
	} from '$lib/components/motion/message-status.svelte';
	import NotificationBell from '$lib/components/motion/notification-bell.svelte';
	import PollVote from '$lib/components/motion/poll-vote.svelte';
	import ReactionPicker from '$lib/components/motion/reaction-picker.svelte';
	import StatusIcon, { type StatusIconStatus } from '$lib/components/motion/status-icon.svelte';
	import TextMorph from '$lib/components/motion/text-morph.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const MORPH_WORDS = ['Sending', 'Sent', 'Delivered', 'Read'];
	const STATUSES: MessageStatusValue[] = ['sending', 'sent', 'delivered', 'read'];
	const ICON_STATUSES: StatusIconStatus[] = ['idle', 'syncing', 'success', 'warning', 'error'];
	const POLL_OPTIONS = [
		{ id: 'ship', label: 'Ship it', votes: 128 },
		{ id: 'wait', label: 'Wait for review', votes: 84 },
		{ id: 'later', label: 'Later', votes: 37 }
	];

	let morphIdx = $state(0);
	let msgIdx = $state(0);
	let iconIdx = $state(0);
	let pollValue = $state<string | null>(null);
	let bellCount = $state(3);
	let reactionValue = $state<string | null>(null);
	let burstOn = $state(true);
	let burstChecked = $state(false);

	$effect(() => {
		const id = setInterval(() => (morphIdx = (morphIdx + 1) % MORPH_WORDS.length), 1800);
		const id2 = setInterval(() => (msgIdx = (msgIdx + 1) % STATUSES.length), 2200);
		const id3 = setInterval(() => (iconIdx = (iconIdx + 1) % ICON_STATUSES.length), 2000);
		return () => {
			clearInterval(id);
			clearInterval(id2);
			clearInterval(id3);
		};
	});
</script>

<svelte:head><title>Micro-d — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Micro-d</h1>

<SoundProvider>
	<div class="mt-10 flex flex-col items-center gap-14">
		<section id="text-morph" class="flex flex-col items-center gap-4 text-center">
			<h2 class="text-sm font-medium text-neutral-500">Text morph</h2>
			<p class="text-3xl font-semibold tracking-tight">
				<TextMorph text={MORPH_WORDS[morphIdx]!} />
			</p>
			<button
				type="button"
				onclick={() => (morphIdx = (morphIdx + 1) % MORPH_WORDS.length)}
				class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
			>
				Next word
			</button>
		</section>

		<section id="message-status" class="flex flex-col items-center gap-4 text-center">
			<h2 class="text-sm font-medium text-neutral-500">Message status</h2>
			<MessageStatus status={STATUSES[msgIdx]!} showLabel />
			<MessageStatus status={STATUSES[msgIdx]!} />
			<div class="flex flex-wrap justify-center gap-2">
				{#each STATUSES as status}
					<button
						type="button"
						aria-pressed={STATUSES[msgIdx] === status}
						onclick={() => (msgIdx = STATUSES.indexOf(status))}
						class="inline-flex h-8 items-center rounded-full border border-neutral-300 bg-card px-3 text-xs font-medium hover:border-neutral-400"
					>
						{status}
					</button>
				{/each}
			</div>
		</section>

		<section id="status-icon" class="flex flex-col items-center gap-4 text-center">
			<h2 class="text-sm font-medium text-neutral-500">Status icon</h2>
			<div class="flex items-center gap-6">
				{#each ICON_STATUSES as status}
					<span class="flex flex-col items-center gap-1.5">
						<StatusIcon status={status} size={28} />
						<span class="text-[11px] text-neutral-500">{status}</span>
					</span>
				{/each}
			</div>
			<StatusIcon status={ICON_STATUSES[iconIdx]!} size={32} />
		</section>

		<section id="poll-vote" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Poll vote</h2>
			<PollVote options={POLL_OPTIONS} bind:value={pollValue} sound />
			<p class="text-xs text-neutral-500">
				{pollValue ? `You voted for ${pollValue}` : 'No vote yet'}
			</p>
		</section>

		<section id="notification-bell" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Notification bell — press to clear</h2>
			<NotificationBell bind:count={bellCount} sound />
			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={() => (bellCount += 1)}
					class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
				>
					New notification
				</button>
				<button
					type="button"
					onclick={() => (bellCount = 12)}
					class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
				>
					Burst to 12
				</button>
			</div>
		</section>

		<section id="reaction-picker" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Reaction picker — hover and pick</h2>
			<div class="pt-10">
				<ReactionPicker bind:value={reactionValue} count={42} sound />
			</div>
			<p class="text-xs text-neutral-500">
				{reactionValue ? `Reacted: ${reactionValue}` : 'No reaction yet'}
			</p>
		</section>

		<section id="confetti" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Confetti</h2>
			<div class="flex flex-wrap justify-center gap-2">
				<button
					type="button"
					onclick={() => void confetti({ origin: { x: window.innerWidth / 2, y: window.innerHeight * 0.65 } })}
					class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
				>
					Burst from page centre
				</button>
				<button
					type="button"
					onclick={(event) => void confetti({ origin: event.currentTarget, count: 110, power: 1.2 })}
					class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
				>
					Burst from button
				</button>
			</div>
		</section>

		<section id="click-burst" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Click burst</h2>
			<ClickBurst enabled={burstOn}>
				<button
					type="button"
					aria-pressed={burstChecked}
					onclick={() => (burstChecked = !burstChecked)}
					class="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-card px-5 text-sm font-medium transition-colors hover:border-neutral-400"
				>
					{burstChecked ? 'Done ✓' : 'Mark done'}
				</button>
			</ClickBurst>
			<button
				type="button"
				aria-pressed={burstOn}
				onclick={() => (burstOn = !burstOn)}
				class="inline-flex h-8 items-center rounded-full border border-neutral-300 bg-card px-3 text-xs font-medium hover:border-neutral-400"
			>
				Burst {burstOn ? 'on' : 'off'}
			</button>
		</section>
	</div>
</SoundProvider>
