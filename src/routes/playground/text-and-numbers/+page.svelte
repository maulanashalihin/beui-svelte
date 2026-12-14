<script lang="ts">
	import AnimatedBadge, { type AnimatedBadgeStatus } from '$lib/components/motion/animated-badge.svelte';
	import AnimatedNumber from '$lib/components/motion/animated-number.svelte';
	import ChromaticTextReveal from '$lib/components/motion/chromatic-text-reveal.svelte';
	import DigitSwap from '$lib/components/motion/digit-swap.svelte';
	import NumberTicker from '$lib/components/motion/number-ticker.svelte';
	import TextCascade from '$lib/components/motion/text-cascade.svelte';
	import TextReveal from '$lib/components/motion/text-reveal.svelte';
	import TextScramble from '$lib/components/motion/text-scramble.svelte';
	import TextShimmer from '$lib/components/motion/text-shimmer.svelte';

	const CARD_NUMBER = '4242 4242 4242 0806';
	const MASKED_NUMBER = '•••• •••• •••• 0806';
	const BADGE_STATES: Array<{ status: AnimatedBadgeStatus; label: string }> = [
		{ status: 'loading', label: 'Syncing' },
		{ status: 'success', label: 'Synced' },
		{ status: 'warning', label: 'Review' },
		{ status: 'danger', label: 'Failed' }
	];
	const SCRAMBLE = ['Inspecting the repository', 'Running the checks', 'Preparing the update'];
	const CASCADE = ['Install skills', 'Open settings', 'Ship updates'];

	let revealed = $state(false);
	let badgeIdx = $state(0);
	let scrambleIdx = $state(0);
	let cascadeIdx = $state(0);
	let tickerValue = $state(48273);
	let revealKey = $state(0);

	const badgeState = $derived(BADGE_STATES[badgeIdx]!);

	$effect(() => {
		const id = setInterval(() => (badgeIdx = (badgeIdx + 1) % BADGE_STATES.length), 1600);
		const id2 = setInterval(() => (cascadeIdx = (cascadeIdx + 1) % CASCADE.length), 2400);
		const id3 = setInterval(() => (tickerValue += Math.floor(Math.random() * 50)), 2500);
		return () => {
			clearInterval(id);
			clearInterval(id2);
			clearInterval(id3);
		};
	});
</script>

<svelte:head><title>Text & numbers — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Text &amp; numbers</h1>

<div class="mt-10 flex flex-col gap-14">
	<section id="animated-badge" class="flex flex-col items-center gap-6 text-center">
		<h2 class="text-sm font-medium text-neutral-500">Animated badge (cycles every 1.6s)</h2>
		<div class="flex h-16 items-center justify-center">
			<AnimatedBadge status={badgeState.status} size="md" aria-live="polite" labelText={badgeState.label}>
				{badgeState.label}
			</AnimatedBadge>
		</div>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
			<AnimatedBadge status="neutral" size="sm">Queued</AnimatedBadge>
			<AnimatedBadge status="info" size="sm">Live</AnimatedBadge>
			<AnimatedBadge status="loading" size="sm">Indexing</AnimatedBadge>
			<AnimatedBadge status="success" size="sm">Verified</AnimatedBadge>
			<AnimatedBadge status="warning" size="sm">Pending</AnimatedBadge>
			<AnimatedBadge status="danger" size="sm">Blocked</AnimatedBadge>
		</div>
	</section>

	<section id="animated-number" class="flex flex-col items-center gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Animated number</h2>
		<p class="text-xs text-neutral-500">Monthly recurring revenue</p>
		<div class="text-4xl font-semibold tracking-tight tabular-nums">
			<AnimatedNumber value={129480} format={(n) => `$${Math.round(n).toLocaleString()}`} />
		</div>
		<p class="text-xs text-emerald-600">+12.4% vs last month</p>
	</section>

	<section id="number-ticker" class="flex flex-col items-center gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Number ticker (live)</h2>
		<p class="text-xs text-neutral-500">Active users</p>
		<NumberTicker
			value={tickerValue}
			class="text-4xl font-semibold tracking-tight tabular-nums"
			format={(n) => n.toLocaleString('en-US')}
		/>
	</section>

	<section id="digit-swap" class="flex flex-col items-center gap-4">
		<h2 class="text-sm font-medium text-neutral-500">Digit swap</h2>
		<div class="flex w-80 flex-col gap-2">
			<span class="text-xs font-medium text-neutral-500">Card number</span>
			<DigitSwap
				value={revealed ? CARD_NUMBER : MASKED_NUMBER}
				animationKey={revealed ? 'revealed' : 'masked'}
				direction={revealed ? 'up' : 'down'}
				suffixLength={4}
				glyphClass={revealed ? 'text-foreground' : 'text-muted-foreground'}
				suffixClass="text-foreground"
				class="font-mono text-lg tracking-[0.08em] tabular-nums"
			/>
		</div>
		<button
			type="button"
			aria-label={revealed ? 'Animate masked number' : 'Animate card number'}
			aria-pressed={revealed}
			onclick={() => (revealed = !revealed)}
			class="h-10 self-center rounded-full border border-neutral-300 px-5 text-sm font-medium transition-colors hover:bg-neutral-100"
		>
			Animate
		</button>
	</section>

	<section id="text-reveal" class="flex flex-col items-center gap-6 text-center">
		<h2 class="text-sm font-medium text-neutral-500">Text reveal</h2>
		{#key revealKey}
			<div class="flex flex-col gap-2">
				<TextReveal
					as="h2"
					text={['Motion that feels', 'considered.']}
					class="text-4xl leading-[0.95] font-semibold tracking-[-0.04em] text-balance sm:text-5xl"
				/>
				<TextReveal
					text="Word by word, with a soft blur."
					delay={0.9}
					stagger={0.05}
					blur={6}
					yOffset="20%"
					class="text-sm text-neutral-500"
				/>
			</div>
		{/key}
		<button
			type="button"
			onclick={() => revealKey++}
			class="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-card px-4 text-xs font-medium hover:border-neutral-400"
		>
			Replay
		</button>
	</section>

	<section id="text-scramble" class="flex flex-col items-center gap-6 text-center">
		<h2 class="text-sm font-medium text-neutral-500">Text scramble</h2>
		<TextScramble text={SCRAMBLE[scrambleIdx]} class="font-mono text-xl font-medium" />
		<button
			type="button"
			onclick={() => (scrambleIdx = (scrambleIdx + 1) % SCRAMBLE.length)}
			class="inline-flex h-9 items-center rounded-full border border-neutral-300 px-4 text-xs font-medium hover:border-neutral-400"
		>
			Next phrase
		</button>
	</section>

	<section id="chromatic-text-reveal" class="flex flex-col items-center gap-4">
		<h2 class="text-sm font-medium text-neutral-500">Chromatic reveal</h2>
		<div class="flex w-full justify-center">
			<ChromaticTextReveal
				prefix="Motion that feels"
				words={['natural.', 'intentional.', 'alive.']}
				startOnView={false}
				class="text-2xl font-medium tracking-[-0.04em]"
			/>
		</div>
	</section>

	<section id="text-cascade" class="flex flex-col items-center gap-4">
		<h2 class="text-sm font-medium text-neutral-500">Cascade &amp; shimmer</h2>
		<p class="text-lg font-medium">
			<TextCascade text={CASCADE[cascadeIdx]!} />
		</p>
		<TextShimmer class="text-3xl font-semibold">Loading projects…</TextShimmer>
		<TextShimmer duration={1.5} class="text-sm">Faster shimmer</TextShimmer>
	</section>
</div>
