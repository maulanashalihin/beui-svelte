<script lang="ts" module>
	import type { AdaptiveStepperActionProps } from './adaptive-stepper-action.svelte';

	export type AdaptiveStepperIncrementProps = Omit<AdaptiveStepperActionProps, 'direction'>;
</script>

<script lang="ts">
	import AdaptiveStepperAction from './adaptive-stepper-action.svelte';

	let props: AdaptiveStepperIncrementProps = $props();
</script>

<AdaptiveStepperAction {...props} direction={1} />
