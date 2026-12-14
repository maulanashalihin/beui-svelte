<script lang="ts" module>
	export interface TextCascadeProps {
		/** Current text. Changing it cascades the letters to the new value. */
		text: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	let { text, class: className }: TextCascadeProps = $props();
</script>

<!--
	Letter-by-letter slot roll for standalone text — the old letters drop away
	as the new ones land, left to right. Same motion as the action-swap
	cascade variant, with a text-first API. (In this port cascade plays as a
	whole-label roll, matching the icon mapping.)
-->
<ActionSwapText value={text} animation="cascade" text={text} class={className} />
