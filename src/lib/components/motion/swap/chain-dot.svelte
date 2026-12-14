<script lang="ts" module>
	import type { Chain } from './types';

	export interface ChainDotProps {
		/** Chain whose glyph and tone fill the dot. */
		chain: Chain;
		/** Dot diameter in px. Default: 16 */
		size?: number;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { chain, size = 16, class: className }: ChainDotProps = $props();
</script>

<span
	style="width: {size}px; height: {size}px;"
	class={cn(
		'inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
		chain.tone,
		className
	)}
>
	{chain.symbol}
</span>
