<script lang="ts">
	import MultiChainSwap from '$lib/components/motion/swap/swap.svelte';
	import WalletCard from '$lib/components/motion/wallet-card/wallet-card.svelte';
	import SignUpForm from '$lib/components/motion/signup-form.svelte';
	import FeedbackWidget from '$lib/components/motion/feedback-widget.svelte';
	import NotFoundGlitch from '$lib/components/motion/not-found/glitch.svelte';
	import NotFoundMagnetic from '$lib/components/motion/not-found/magnetic.svelte';
	import NotFoundSpotlight from '$lib/components/motion/not-found/spotlight.svelte';
	import NotFoundStacked from '$lib/components/motion/not-found/stacked.svelte';
	import NotFoundTerminal from '$lib/components/motion/not-found/terminal.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';

	const ACCOUNTS = [
		{ id: 'main', name: 'Main Wallet', address: '0x8f3Cb1a29e4D7c6F1B2a3E9d0C4b5A6f7D8e9C0b' },
		{ id: 'trading', name: 'Trading', address: '0x1a2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e8F9a0B' },
		{ id: 'cold', name: 'Cold Storage', address: '0x9F8e7D6c5B4a3E2d1C0b9A8f7E6d5C4b3A2e1F0d' }
	];

	const RECENT_SEARCHES = ['vitalik.eth', '0xA0b8…6EB4', 'Uniswap', 'Send to Trading'];

	let balance = $state(12480.32);
	let formError = $state<string | undefined>(undefined);
	let attempts = 0;

	async function submitFeedback() {
		await new Promise((resolve) => setTimeout(resolve, 900));
		attempts += 1;
		if (attempts === 1) {
			throw new Error('Preview submission failed');
		}
	}
</script>

<svelte:head><title>Blocks C — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Blocks C: swap, wallet, forms &amp; 404s</h1>

<div class="mt-10 flex flex-col gap-12">
	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Multi-chain swap</h2>
		<div class="flex w-full items-center justify-center">
			<MultiChainSwap />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Wallet card</h2>
		<div class="flex w-full flex-col items-center gap-4 p-6">
			<WalletCard
				accounts={ACCOUNTS}
				{balance}
				defaultChange={124.5}
				searchRecent={RECENT_SEARCHES}
				hasNotifications
			/>
			<Button
				variant="ghost"
				size="sm"
				onclick={() =>
					(balance += (Math.random() > 0.5 ? 1 : -1) * (50 + Math.random() * 400))}
			>
				Simulate balance change
			</Button>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Sign-up form</h2>
		<div class="flex w-full justify-center py-4">
			<SignUpForm
				description="Sign up with taken@example.com to see the failure state."
				errorMessage={formError}
				onSubmit={async (values) => {
					formError = undefined;
					await new Promise((resolve) => setTimeout(resolve, 1200));
					if (values.email.toLowerCase().startsWith('taken@')) {
						formError = 'That email is already registered.';
						throw new Error('Email already registered');
					}
				}}
			>
				{#snippet footer()}
					Already have an account?
					<button
						type="button"
						class="font-medium text-foreground underline underline-offset-4"
					>
						Sign in
					</button>
				{/snippet}
			</SignUpForm>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Feedback widget</h2>
		<div
			class="relative h-80 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background"
		>
			<!-- Faux app surface so the corner trigger has something to sit on. -->
			<div class="border-b border-border px-5 py-3">
				<div class="h-2.5 w-24 rounded-full bg-muted-foreground/20"></div>
			</div>
			<div class="flex flex-col gap-3 p-5">
				<div class="h-2.5 w-3/4 rounded-full bg-muted-foreground/15"></div>
				<div class="h-2.5 w-1/2 rounded-full bg-muted-foreground/15"></div>
				<div class="h-24 w-full rounded-2xl bg-muted-foreground/[0.06]"></div>
				<div class="h-2.5 w-2/3 rounded-full bg-muted-foreground/15"></div>
			</div>

			<FeedbackWidget onSubmit={submitFeedback} />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Not found — glitch</h2>
		<div class="w-full">
			<NotFoundGlitch />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Not found — magnetic</h2>
		<div class="w-full">
			<NotFoundMagnetic />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Not found — spotlight</h2>
		<div class="w-full">
			<NotFoundSpotlight />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Not found — stacked</h2>
		<div class="w-full">
			<NotFoundStacked />
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Not found — terminal</h2>
		<div class="w-full">
			<NotFoundTerminal />
		</div>
	</section>
</div>
