<script lang="ts">
	import DeleteButton from '$lib/components/motion/delete-button.svelte';
	import DownloadButton from '$lib/components/motion/download-button.svelte';
	import LockToggle from '$lib/components/motion/lock-toggle.svelte';
	import MuteToggle from '$lib/components/motion/mute-toggle.svelte';
	import RefreshButton from '$lib/components/motion/refresh-button.svelte';
	import SendButton from '$lib/components/motion/send-button.svelte';
	import ShareButton from '$lib/components/motion/share-button.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

	let muted = $state(false);
	let locked = $state(true);
	let copied = $state(false);

	// A slow, honest download: reports progress as it goes.
	async function slowDownload(report: (progress: number) => void) {
		const started = Date.now();
		const total = 3200;
		await new Promise<void>((resolve) => {
			const tick = () => {
				const p = Math.min(1, (Date.now() - started) / total);
				report(p);
				if (p < 1) setTimeout(tick, 60);
				else resolve();
			};
			tick();
		});
	}
</script>

<svelte:head><title>Micro buttons B — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Micro buttons B</h1>
<p class="mt-2 text-sm text-neutral-500">
	Delete, download, send, refresh, share, mute and lock — each with its sound on.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col gap-16">
		<section id="delete-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Delete button</h2>
			<DeleteButton sound onDelete={() => delay(1000)} />
			<p class="text-xs text-neutral-400">Press the bin, then confirm or cancel.</p>
		</section>

		<section id="download-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Download button</h2>
			<div class="flex flex-wrap items-center justify-center gap-3">
				<DownloadButton sound />
				<DownloadButton sound onDownload={slowDownload} />
			</div>
			<p class="text-xs text-neutral-400">Left runs itself; right reports real progress.</p>
		</section>

		<section id="send-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Send button</h2>
			<SendButton sound onSend={() => delay(800)} />
		</section>

		<section id="refresh-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Refresh button</h2>
			<RefreshButton sound onRefresh={() => delay(1400)} />
		</section>

		<section id="share-button" class="flex flex-col items-center gap-4 pt-24">
			<h2 class="text-sm font-medium text-neutral-500">Share button</h2>
			<ShareButton
				sound
				onAction={async (id) => {
					await delay(400);
					if (id === 'copy') {
						copied = true;
						setTimeout(() => (copied = false), 2000);
					}
				}}
			/>
			<p class="h-4 text-xs text-neutral-500" aria-live="polite">
				{copied ? 'Link copied to clipboard' : 'Open the fan and pick an action'}
			</p>
		</section>

		<section id="mute-toggle" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Mute toggle</h2>
			<div class="flex items-center gap-3">
				<MuteToggle sound />
				<MuteToggle sound defaultMuted />
				<MuteToggle sound bind:muted />
			</div>
			<p class="text-xs text-neutral-400">
				Uncontrolled, starts muted, and bound — currently {muted ? 'muted' : 'unmuted'}.
			</p>
		</section>

		<section id="lock-toggle" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Lock toggle</h2>
			<div class="flex items-center gap-3">
				<LockToggle sound />
				<LockToggle sound defaultLocked={false} />
				<LockToggle sound bind:locked />
				<LockToggle sound showLabel={false} />
			</div>
			<p class="text-xs text-neutral-400">
				Locked, starts unlocked, bound ({locked ? 'locked' : 'unlocked'}), and icon-only.
			</p>
		</section>
	</div>
</SoundProvider>
