<script lang="ts" module>
	import type { Chain, Token } from './types';

	export interface TokenDotProps {
		/** Token whose ticker initials fill the main disc. */
		token: Token;
		/** Chain whose tone fills the badge overlapping the corner. */
		chain: Chain;
		/** Disc diameter in px. Default: 28 */
		size?: number;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { token, chain, size = 28, class: className }: TokenDotProps = $props();
</script>

<span
	class={cn('relative inline-flex shrink-0', className)}
	style="width: {size}px; height: {size}px;"
>
	<span
		class="absolute inset-0 inline-flex items-center justify-center rounded-full border border-border bg-background text-[11px] font-semibold text-foreground"
	>
		{token.symbol.slice(0, 2)}
	</span>
	<span
		style="width: {size * 0.42}px; height: {size * 0.42}px;"
		class={cn('absolute -right-0.5 -bottom-0.5 rounded-full border-2 border-card', chain.tone)}
	>
	</span>
</span>
