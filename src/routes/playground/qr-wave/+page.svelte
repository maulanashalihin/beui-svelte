<script lang="ts">
	import { Check, Crown, QrCode as QrCodeIcon } from 'lucide-svelte';
	import AnimatedQrCode, { type QrCodeVariant } from '$lib/components/motion/qr-code.svelte';
	import WaveReveal, { type WaveRevealType } from '$lib/components/motion/wave-reveal.svelte';

	const QR_VARIANTS: { value: QrCodeVariant; label: string }[] = [
		{ value: 'swarm', label: 'Swarm' },
		{ value: 'ripple', label: 'Ripple' },
		{ value: 'scan', label: 'Scan' },
		{ value: 'smoke', label: 'Smoke' }
	];
	const WAVE_TYPES: { value: WaveRevealType; label: string }[] = [
		{ value: 'vertical', label: 'Vertical' },
		{ value: 'center', label: 'Center' },
		{ value: 'horizontal', label: 'Horizontal' }
	];

	let qrVariant = $state<QrCodeVariant>('swarm');
	let qrShown = $state(false);
	let waveType = $state<WaveRevealType>('vertical');
	let upgraded = $state(false);

	const pillClass = (active: boolean) =>
		`h-8 rounded-full px-3.5 text-xs font-medium transition-colors ${
			active
				? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
				: 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'
		}`;
</script>

<svelte:head><title>QR code & wave reveal — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">QR code &amp; wave reveal</h1>
<p class="mt-2 text-sm text-neutral-500">
	One screen builds itself a QR code piece by piece; the other carries a whole new screen in on a
	lens of colour and light. Press each control and watch it settle.
</p>

<div class="mt-10 flex flex-col gap-16">
	<section class="flex flex-col items-center gap-4">
		<h2 class="text-sm font-medium text-neutral-500">Animated QR code</h2>
		<div role="group" aria-label="Arrival style" class="flex gap-1 rounded-full border border-neutral-300 p-1 dark:border-neutral-700">
			{#each QR_VARIANTS as item (item.value)}
				<button
					type="button"
					aria-pressed={qrVariant === item.value}
					onclick={() => (qrVariant = item.value)}
					class={pillClass(qrVariant === item.value)}
				>
					{item.label}
				</button>
			{/each}
		</div>
		<AnimatedQrCode value="https://beui.dev" shown={qrShown} variant={qrVariant} />
		<button
			type="button"
			aria-pressed={qrShown}
			onclick={() => (qrShown = !qrShown)}
			class="inline-flex h-9 items-center gap-2 rounded-full border border-neutral-300 px-4 text-sm font-medium transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
		>
			<QrCodeIcon class="size-4" aria-hidden="true" />
			{qrShown ? 'Hide code' : 'Show code'}
		</button>
	</section>

	<!-- Both screens share one layout, so each part changes in place as the wave
		passes over it: the crown turns into the check, the rows into the receipt. -->
	<section class="flex flex-col items-center gap-5">
		<h2 class="text-sm font-medium text-neutral-500">Wave reveal</h2>
		{#snippet revealedScreen()}
			<div class="flex flex-col gap-5 p-5">
				<div class="flex flex-col items-center gap-3 pt-2 text-center">
					<span class="grid size-12 place-items-center rounded-full bg-emerald-500 text-white">
						<Check class="size-5" strokeWidth={2.5} aria-hidden="true" />
					</span>
					<div class="space-y-1">
						<p class="text-xs text-neutral-500">You're now on</p>
						<p class="text-base font-medium">Pro plan</p>
					</div>
					<p class="flex items-baseline gap-1">
						<span class="text-3xl font-semibold tracking-tight tabular-nums">$12</span>
						<span class="text-sm text-neutral-500">/ month</span>
					</p>
				</div>
				<dl class="divide-y divide-neutral-200 rounded-xl border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
					{#each [['Projects', 'Unlimited'], ['Started', 'Today'], ['Next bill', 'Dec 25']] as row (row[0])}
						<div class="flex items-center justify-between gap-3 px-3 py-2.5">
							<dt class="text-neutral-500">{row[0]}</dt>
							<dd class="font-medium tabular-nums">{row[1]}</dd>
						</div>
					{/each}
				</dl>
				<button
					type="button"
					onclick={() => (upgraded = false)}
					class="h-10 rounded-full border border-neutral-300 text-sm font-medium outline-none transition-colors hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 dark:border-neutral-700 dark:hover:bg-neutral-800"
				>
					Done
				</button>
			</div>
		{/snippet}

		<WaveReveal
			type={waveType}
			revealed={upgraded}
			revealedContent={revealedScreen}
			class="w-full max-w-[19rem] rounded-2xl border border-neutral-200 dark:border-neutral-800"
		>
			<div class="flex flex-col gap-5 p-5">
				<div class="flex flex-col items-center gap-3 pt-2 text-center">
					<span class="grid size-12 place-items-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
						<Crown class="size-5" aria-hidden="true" />
					</span>
					<div class="space-y-1">
						<p class="text-xs text-neutral-500">Upgrade to</p>
						<p class="text-base font-medium">Pro plan</p>
					</div>
					<p class="flex items-baseline gap-1">
						<span class="text-3xl font-semibold tracking-tight tabular-nums">$12</span>
						<span class="text-sm text-neutral-500">/ month</span>
					</p>
				</div>
				<dl class="divide-y divide-neutral-200 rounded-xl border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
					{#each [['Projects', 'Unlimited'], ['Billing', 'Monthly'], ['Card', 'Visa ·· 4242']] as row (row[0])}
						<div class="flex items-center justify-between gap-3 px-3 py-2.5">
							<dt class="text-neutral-500">{row[0]}</dt>
							<dd class="font-medium tabular-nums">{row[1]}</dd>
						</div>
					{/each}
				</dl>
				<button
					type="button"
					onclick={() => (upgraded = true)}
					class="h-10 rounded-full bg-neutral-900 text-sm font-medium text-white outline-none transition-colors hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
				>
					Upgrade
				</button>
			</div>
		</WaveReveal>

		<div role="group" aria-label="Wave type" class="flex gap-1 rounded-full border border-neutral-300 p-1 dark:border-neutral-700">
			{#each WAVE_TYPES as item (item.value)}
				<button
					type="button"
					aria-pressed={waveType === item.value}
					onclick={() => (waveType = item.value)}
					class={pillClass(waveType === item.value)}
				>
					{item.label}
				</button>
			{/each}
		</div>
	</section>
</div>
