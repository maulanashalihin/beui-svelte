<script lang="ts">
	import { ArrowUpRight } from 'lucide-svelte';
	import AdaptiveStepper from '$lib/components/motion/adaptive-stepper.svelte';
	import AdaptiveStepperDecrement from '$lib/components/motion/adaptive-stepper-decrement.svelte';
	import AdaptiveStepperIncrement from '$lib/components/motion/adaptive-stepper-increment.svelte';
	import AdaptiveStepperValue from '$lib/components/motion/adaptive-stepper-value.svelte';
	import BeforeAfterSlider from '$lib/components/motion/before-after-slider.svelte';
	import SharedLayoutBg from '$lib/components/motion/shared-layout-bg.svelte';
	import SharedLayoutBgItem from '$lib/components/motion/shared-layout-bg-item.svelte';

	const PHOTO =
		'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80';

	const items = [
		{ title: 'Inbox', body: '12 unread threads, 3 mentions today.' },
		{ title: 'Drafts', body: '4 posts waiting for a final pass.' },
		{ title: 'Releases', body: 'Last shipped 2 days ago, v0.4.1.' },
		{ title: 'Billing', body: 'Plan renews on the 1st of next month.' }
	];

	let qty = $state(2);
</script>

{#snippet beforeImg()}
	<img src={PHOTO} alt="Lake house at dawn, unedited" draggable={false} class="h-full w-full object-cover brightness-90 contrast-75 grayscale" />
{/snippet}
{#snippet afterImg()}
	<img src={PHOTO} alt="Lake house at dawn, color graded" draggable={false} class="h-full w-full object-cover" />
{/snippet}

<svelte:head><title>Stepper & shared layout — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Stepper, shared bg &amp; before/after</h1>

<div class="mt-10 flex flex-col gap-14">
	<section id="adaptive-stepper" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Adaptive stepper — value {qty}</h2>
		<AdaptiveStepper bind:value={qty} min={0} max={10} name="qty">
			<AdaptiveStepperDecrement />
			<AdaptiveStepperValue />
			<AdaptiveStepperIncrement />
		</AdaptiveStepper>
	</section>

	<section id="shared-layout-bg" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Shared layout bg — hover/focus rows</h2>
		<SharedLayoutBg class="max-w-lg">
			{#each items as item (item.title)}
				<SharedLayoutBgItem id={item.title}>
					<button type="button" class="group flex w-full flex-col gap-1 px-2 py-3 text-left">
						<span class="flex w-full items-center justify-between gap-3">
							<span class="text-sm font-medium">{item.title}</span>
							<ArrowUpRight class="h-3.5 w-3.5 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
						</span>
						<p class="text-sm text-neutral-500">{item.body}</p>
					</button>
				</SharedLayoutBgItem>
			{/each}
		</SharedLayoutBg>
	</section>

	<section id="before-after-slider" class="flex flex-col gap-3">
		<h2 class="text-sm font-medium text-neutral-500">Before / after — drag the handle</h2>
		<div class="mx-auto w-full max-w-xl min-w-0">
			<BeforeAfterSlider before={beforeImg} after={afterImg} />
		</div>
	</section>
</div>
