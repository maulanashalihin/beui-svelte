<script lang="ts">
	import HoldActionButton from '$lib/components/motion/hold-action-button.svelte';
	import SlideActionButton from '$lib/components/motion/slide-action-button.svelte';

	let confirmed = $state(false);
	let continued = $state(false);

	function confirm() {
		confirmed = true;
		setTimeout(() => (confirmed = false), 1800);
	}
	function cont() {
		continued = true;
		setTimeout(() => (continued = false), 1800);
	}
</script>

<svelte:head><title>Action buttons — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Hold &amp; slide action buttons</h1>

<div class="mt-10 flex flex-col items-center gap-3">
	<HoldActionButton onHoldComplete={confirm}>Hold for vertical fill</HoldActionButton>
	<HoldActionButton type="horizontal" onHoldComplete={confirm}>
		Hold for horizontal fill
	</HoldActionButton>
	<p class="h-4 text-xs text-neutral-500" aria-live="polite">
		{confirmed ? 'Action confirmed' : 'Release early to cancel'}
	</p>

	<div class="my-4 h-px w-64 bg-neutral-200"></div>

	<SlideActionButton completeLabel="Ready" onComplete={cont}>
		Slide to continue
	</SlideActionButton>
	<p class="h-4 text-xs text-neutral-500" aria-live="polite">
		{continued ? 'Action completed' : 'Drag the arrow to the end'}
	</p>
</div>
