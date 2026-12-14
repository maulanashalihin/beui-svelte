<script lang="ts" module>
	import ActionSwapText, { type ActionSwapTextProps } from './action-swap-text.svelte';

	export type ActionSwapRollTextProps = Omit<ActionSwapTextProps, 'animation'>;
</script>

<script lang="ts">
	let props: ActionSwapRollTextProps = $props();
</script>

<ActionSwapText {...props} animation="roll" />
