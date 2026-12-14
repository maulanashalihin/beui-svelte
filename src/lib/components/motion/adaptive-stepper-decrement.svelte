<script lang="ts" module>
	import type { AdaptiveStepperActionProps } from './adaptive-stepper-action.svelte';

	export type AdaptiveStepperDecrementProps = Omit<AdaptiveStepperActionProps, 'direction'>;
</script>

<script lang="ts">
	import AdaptiveStepperAction from './adaptive-stepper-action.svelte';

	let props: AdaptiveStepperDecrementProps = $props();
</script>

<AdaptiveStepperAction {...props} direction={-1} />
