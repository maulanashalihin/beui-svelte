<script lang="ts" module>
	import ActionSwapIcon, { type ActionSwapIconProps } from './action-swap-icon.svelte';

	export type ActionSwapRollIconProps = Omit<ActionSwapIconProps, 'animation'>;
</script>

<script lang="ts">
	let props: ActionSwapRollIconProps = $props();
</script>

<ActionSwapIcon {...props} animation="roll" />
