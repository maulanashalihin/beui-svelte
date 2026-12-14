<script lang="ts">
	import { ArrowRight, Sparkles } from 'lucide-svelte';
	import MagneticButton from '$lib/components/motion/button/magnetic-button.svelte';
	import MetallicButton from '$lib/components/motion/button/metallic-button.svelte';
	import StatefulButton, {
		type ButtonState
	} from '$lib/components/motion/button/stateful-button.svelte';
	import ExpandingArrowButton from '$lib/components/motion/expanding-arrow-button.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	let okState = $state<ButtonState>('idle');
	let errState = $state<ButtonState>('idle');

	function run(target: 'ok' | 'err') {
		const setter = target === 'ok' ? (v: ButtonState) => (okState = v) : (v: ButtonState) => (errState = v);
		setter('loading');
		setTimeout(() => {
			setter(target === 'ok' ? 'success' : 'error');
			setTimeout(() => setter('idle'), 1800);
		}, 1400);
	}
</script>

{#snippet arrowIcon()}
	<ArrowRight class="h-4 w-4" />
{/snippet}
{#snippet sparkleIcon()}
	<Sparkles class="h-4 w-4" />
{/snippet}

<svelte:head><title>Button variants — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Button variants</h1>

<SoundProvider>
	<div class="mt-10 flex flex-col items-center gap-10">
		<section id="stateful-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Stateful</h2>
			<div class="flex flex-col items-center justify-center gap-3">
				<StatefulButton
					state={okState}
					variant="primary"
					size="md"
					sound
					onclick={() => run('ok')}
					loadingText="Saving"
					successText="Saved"
					icon={arrowIcon}
				>
					Save changes
				</StatefulButton>
				<StatefulButton
					state={errState}
					variant="secondary"
					size="md"
					sound
					onclick={() => run('err')}
					loadingText="Submitting"
					errorText="Failed"
					icon={arrowIcon}
				>
					Submit
				</StatefulButton>
			</div>
		</section>

		<section id="magnetic-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Magnetic — hover to pull</h2>
			<div class="flex flex-wrap items-center justify-center gap-4">
				<MagneticButton variant="primary" size="md" strength={0.35}>
					Hover me {@render arrowIcon()}
				</MagneticButton>
				<MagneticButton variant="secondary" size="md" strength={0.25}>Subtle pull</MagneticButton>
				<MagneticButton variant="outline" size="md" strength={0.5}>Strong pull</MagneticButton>
			</div>
		</section>

		<section id="metallic-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Metallic — hover for the sweep</h2>
			<div class="flex flex-wrap items-center justify-center gap-3 px-6 py-2">
				<MetallicButton>
					Continue {@render arrowIcon()}
				</MetallicButton>
				<MetallicButton size="sm">
					Generate {@render sparkleIcon()}
				</MetallicButton>
				<MetallicButton size="icon" aria-label="Magic tools">
					{@render sparkleIcon()}
				</MetallicButton>
			</div>
		</section>

		<section id="expanding-arrow-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Expanding arrow — hover</h2>
			<ExpandingArrowButton>Book a demo</ExpandingArrowButton>
		</section>
	</div>
</SoundProvider>
