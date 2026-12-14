<script lang="ts">
	import BackToTop from '$lib/components/motion/back-to-top.svelte';
	import ClapButton from '$lib/components/motion/clap-button.svelte';
	import PasswordReveal from '$lib/components/motion/password-reveal.svelte';
	import PinButton from '$lib/components/motion/pin-button.svelte';
	import ResendButton from '$lib/components/motion/resend-button.svelte';
	import TaskCheck from '$lib/components/motion/task-check.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const NOTES = [
		{ id: 'roadmap', title: 'Q3 roadmap' },
		{ id: 'launch', title: 'Launch checklist' },
		{ id: 'ideas', title: 'Ideas backlog' }
	];
	const TASKS = ['Review the pull request', 'Write release notes', 'Ship the update'];
	const ROWS = Array.from({ length: 16 }, (_, index) => index);

	let pinnedNotes = $state<string[]>(['ideas']);
	// Pinned rows first, newest pin on top; the rest keep their order.
	const sortedNotes = $derived([
		...[...pinnedNotes]
			.reverse()
			.flatMap((id) => NOTES.filter((note) => note.id === id)),
		...NOTES.filter((note) => !pinnedNotes.includes(note.id))
	]);
	function toggleNote(id: string, next: boolean) {
		pinnedNotes = next
			? [...pinnedNotes.filter((value) => value !== id), id]
			: pinnedNotes.filter((value) => value !== id);
	}

	let clapCount = $state(128);
	let myClaps = $state(0);

	let done = $state([false, false, false]);
	function setDone(index: number, value: boolean) {
		done = done.map((item, i) => (i === index ? value : item));
	}

	let password = $state('hunter2-beui');
	let passwordVisible = $state(false);

	let scrollerEl = $state<HTMLDivElement | null>(null);
</script>

<svelte:head><title>Micro buttons C — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Micro buttons C</h1>
<p class="mt-2 text-sm text-neutral-500">
	Pin, clap, task check, password reveal, resend timer and back-to-top — each with its sound on.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col gap-16">
		<section id="pin-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Pin button</h2>
			<div class="flex flex-wrap items-center justify-center gap-3">
				<PinButton sound />
				<PinButton sound defaultPinned />
			</div>
			<div class="w-full max-w-64">
				<ul class="flex flex-col gap-1.5">
					{#each sortedNotes as note (note.id)}
						<li
							class="flex items-center justify-between gap-2 rounded-xl border border-border py-1.5 pr-1.5 pl-3 text-sm"
						>
							<span class="truncate">{note.title}</span>
							<PinButton
								sound
								showLabel={false}
								name={note.title}
								pinned={pinnedNotes.includes(note.id)}
								onPinnedChange={(next) => toggleNote(note.id, next)}
							/>
						</li>
					{/each}
				</ul>
			</div>
			<p class="text-xs text-neutral-400">Pinned notes float to the top.</p>
		</section>

		<section id="clap-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Clap button</h2>
			<div class="pt-10">
				<ClapButton sound maxClaps={12} bind:count={clapCount} bind:claps={myClaps} />
			</div>
			<p class="text-xs text-neutral-400">Tap, hold to auto-clap — the cap is 12.</p>
		</section>

		<section id="task-check" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Task check</h2>
			<div class="flex flex-col gap-3">
				{#each TASKS as task, index (task)}
					<TaskCheck
						sound
						checked={done[index]!}
						onCheckedChange={(value) => setDone(index, value)}
					>
						{task}
					</TaskCheck>
				{/each}
			</div>
		</section>

		<section id="password-reveal" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Password reveal</h2>
			<div class="w-64">
				<PasswordReveal sound bind:value={password} bind:visible={passwordVisible} />
			</div>
			<p class="text-xs text-neutral-400">Press the eye — the letters land one by one.</p>
		</section>

		<section id="resend-button" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Resend button</h2>
			<ResendButton
				sound
				seconds={5}
				onResend={() => new Promise((resolve) => setTimeout(resolve, 700))}
			/>
			<p class="text-xs text-neutral-400">A five-second cooldown, then it wakes up.</p>
		</section>

		<section id="back-to-top" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Back to top</h2>
			<div class="w-full max-w-[260px]">
				<div class="relative">
					<div
						bind:this={scrollerEl}
						class="h-[260px] overflow-y-auto rounded-2xl border border-border p-3 overscroll-contain [scrollbar-width:none]"
					>
						<div class="flex flex-col gap-2.5">
							{#each ROWS as row (row)}
								<div class="flex items-center gap-2.5">
									<div
										class="size-7 shrink-0 rounded-full border border-border"
									></div>
									<div class="flex flex-1 flex-col gap-1.5">
										<div
											class="h-2 rounded-full bg-muted"
											style="width: {55 + ((row * 37) % 40)}%;"
										></div>
										<div class="h-2 w-1/3 rounded-full bg-muted/60"></div>
									</div>
								</div>
							{/each}
						</div>
					</div>
					<BackToTop
						sound
						target={scrollerEl}
						threshold={120}
						class="absolute right-3 bottom-3"
					/>
				</div>
			</div>
			<p class="text-xs text-neutral-400">Scroll the box — the ring fills to the bottom.</p>
		</section>
	</div>
</SoundProvider>
