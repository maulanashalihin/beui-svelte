<script lang="ts" module>
	import ActionSwapButton, {
		type ActionSwapButtonProps
	} from './action-swap-button.svelte';

	export type ActionSwapRollButtonProps = Omit<ActionSwapButtonProps, 'animation'>;
</script>

<script lang="ts">
	let { value = $bindable(), ...rest }: ActionSwapRollButtonProps = $props();
</script>

<ActionSwapButton bind:value {...rest} animation="roll" />
