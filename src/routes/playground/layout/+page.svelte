<script lang="ts">
	import Alert from '$lib/components/motion/alert.svelte';
	import AlertAction from '$lib/components/motion/alert-action.svelte';
	import AlertClose from '$lib/components/motion/alert-close.svelte';
	import AlertContent from '$lib/components/motion/alert-content.svelte';
	import AlertDescription from '$lib/components/motion/alert-description.svelte';
	import AlertIcon from '$lib/components/motion/alert-icon.svelte';
	import AlertTitle from '$lib/components/motion/alert-title.svelte';
	import AspectRatio from '$lib/components/motion/aspect-ratio.svelte';
	import AspectRatioImage from '$lib/components/motion/aspect-ratio-image.svelte';
	import AvatarGroup from '$lib/components/motion/avatar-group.svelte';
	import Card from '$lib/components/motion/card.svelte';
	import CardAction from '$lib/components/motion/card-action.svelte';
	import CardContent from '$lib/components/motion/card-content.svelte';
	import CardDescription from '$lib/components/motion/card-description.svelte';
	import CardFooter from '$lib/components/motion/card-footer.svelte';
	import CardHeader from '$lib/components/motion/card-header.svelte';
	import CardTitle from '$lib/components/motion/card-title.svelte';
	import Marquee from '$lib/components/motion/marquee.svelte';
	import TiltCard from '$lib/components/motion/tilt-card.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import Checkbox from '$lib/components/motion/checkbox.svelte';

	const photo = (id: string) =>
		`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=96&h=96&q=80`;
	const MEMBERS = [
		{ id: 'maya', name: 'Maya Chen', src: photo('1494790108377-be9c29b29330') },
		{ id: 'leo', name: 'Leo Hart', src: photo('1507003211169-0a1dd7228f2d') },
		{ id: 'ines', name: 'Ines Duarte', src: photo('1438761681033-6461ffad8d80') },
		{ id: 'sam', name: 'Sam Okafor', src: photo('1500648767791-00dcc994a43e') },
		{ id: 'noah', name: 'Noah Berg', src: photo('1472099645785-5658abf4ff4e') },
		{ id: 'aria', name: 'Aria Patel' },
		{ id: 'zoe', name: 'Zoe Laurent', src: photo('1534528741775-53994a69daeb') },
		{ id: 'kai', name: 'Kai Moreno' }
	];

	let alertOpen = $state(true);
	let planChecked = $state(true);
	let ratio = $state(16 / 9);
</script>

<svelte:head><title>Layout — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Layout blocks</h1>

<div class="mt-10 flex flex-col gap-14">
	<section id="card" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Card (interactive, checkbox owns it)</h2>
		<Card interactive selected={planChecked} class="w-80">
			<CardHeader>
				<CardTitle>Pro plan</CardTitle>
				<CardDescription>Everything you need to ship faster.</CardDescription>
				<CardAction>
					<Checkbox bind:checked={planChecked} aria-label="Select Pro plan" />
				</CardAction>
			</CardHeader>
			<CardContent>Unlimited projects, priority support, custom domains.</CardContent>
			<CardFooter>
				<Button size="sm">Start trial</Button>
				<span class="text-xs text-neutral-400">$12/mo</span>
			</CardFooter>
		</Card>
		<Card variant="muted" size="compact" class="w-80">
			<CardHeader>
				<CardTitle>Compact muted</CardTitle>
			</CardHeader>
			<CardContent>Tighter spacing via the compact size.</CardContent>
		</Card>
	</section>

	<section id="alert" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Alert (close it, then reopen)</h2>
		{#if alertOpen}
			<Alert variant="success" bind:open={alertOpen} class="max-w-md">
				<AlertIcon />
				<AlertContent>
					<AlertTitle>Changes saved</AlertTitle>
					<AlertDescription>Your profile was updated successfully.</AlertDescription>
					<AlertAction><Button size="sm" variant="secondary">Undo</Button></AlertAction>
				</AlertContent>
				<AlertClose />
			</Alert>
		{:else}
			<Button size="sm" onclick={() => (alertOpen = true)}>Show alert again</Button>
		{/if}
		<Alert variant="destructive" defaultOpen={false} class="max-w-md">
			<AlertIcon />
			<AlertContent>
				<AlertTitle>Payment failed</AlertTitle>
				<AlertDescription>Check your card details and try again.</AlertDescription>
			</AlertContent>
		</Alert>
	</section>

	<section id="avatar-group" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Avatar group — hover to part, click +N</h2>
		<AvatarGroup members={MEMBERS} max={4} size="lg" label="Project members" />
	</section>

	<section id="aspect-ratio" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Aspect ratio — morph the ratio</h2>
		<div class="flex gap-2">
			<Button size="sm" variant={ratio === 16 / 9 ? 'primary' : 'secondary'} onclick={() => (ratio = 16 / 9)}>16:9</Button>
			<Button size="sm" variant={ratio === 1 ? 'primary' : 'secondary'} onclick={() => (ratio = 1)}>1:1</Button>
			<Button size="sm" variant={ratio === 4 / 5 ? 'primary' : 'secondary'} onclick={() => (ratio = 4 / 5)}>4:5</Button>
		</div>
		<AspectRatio {ratio} class="max-w-sm rounded-2xl border border-border bg-muted">
			<AspectRatioImage
				alt="Mountain landscape"
				width={1600}
				height={900}
				src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=800&q=80"
			/>
		</AspectRatio>
	</section>

	<section id="marquee" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Marquee</h2>
		<Marquee class="max-w-md">
			{#each ['Motion', 'Spring', 'Gesture', 'Layout', 'Presence', 'A11y'] as word (word)}
				<span class="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium">{word}</span>
			{/each}
		</Marquee>
	</section>

	<section id="tilt-card" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Tilt card — move your pointer over it</h2>
		<TiltCard class="w-64 border border-border bg-card p-6 text-center">
			<p class="text-lg font-semibold">Hover me</p>
			<p class="text-sm text-neutral-500">The card tilts toward your cursor.</p>
		</TiltCard>
	</section>
</div>
