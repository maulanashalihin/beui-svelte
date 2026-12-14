<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface IconSwapProps {
		/** Changes whenever the icon should change (copy → copied, running → done). */
		id: string;
		/**
		 * Icon snippet for the `id` key, captured per layer so the exiting layer
		 * keeps the old icon. Takes precedence over `children` when set.
		 */
		icon?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import ActionSwapIcon from '../motion/action-swap/action-swap-icon.svelte';
	import { cn } from '../../utils';

	let { id, icon, class: className, children }: IconSwapProps = $props();

	const resolvedIcon = $derived(icon ?? children);
</script>

<!--
	Crossfades one status icon into the next with a little scale and a 2px
	blur, so the change reads as one icon morphing rather than two crossing.
	Reduced motion keeps the fade and drops the scale (inside ActionSwapIcon).
-->
<span class={cn('grid place-items-center', className)}>
	<ActionSwapIcon value={id} icon={resolvedIcon}>
		{@render resolvedIcon?.()}
	</ActionSwapIcon>
</span>
