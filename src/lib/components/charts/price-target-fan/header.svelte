<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface PriceTargetFanHeaderProps {
		children?: Snippet;
		/** Classes merged onto the header row. */
		class?: string;
	}
</script>

<script lang="ts">
	import NumberTicker from '../../motion/number-ticker.svelte';
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';
	import { ink, LOW, UP } from './utils';

	let { children, class: className }: PriceTargetFanHeaderProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanHeader');
</script>

<div class={cn('mb-1 flex items-end justify-between px-1', className)}>
	{#if children}
		{@render children()}
	{:else}
		<div class="flex flex-wrap items-center gap-2">
			<NumberTicker
				value={Math.round(ctx.head.price * 100)}
				format={(v) => (v / 100).toFixed(2)}
				prefix="$"
				duration={0.5}
				class="font-mono text-2xl font-medium tabular-nums tracking-tight text-foreground"
			/>
			<span
				class="font-mono text-xs font-medium tabular-nums"
				style="color: {ink(ctx.head.color ?? (ctx.headPct >= 0 ? UP : LOW))};"
			>
				<NumberTicker
					value={Math.round(Math.abs(ctx.headPct) * 10)}
					format={(v) => (Math.abs(v) / 10).toFixed(1)}
					prefix={ctx.headPct >= 0 ? '+' : '−'}
					suffix="%"
					duration={0.5}
				/>
			</span>
			<span class="text-xs text-muted-foreground">{ctx.t('target', { key: ctx.head.key })}</span>
		</div>
	{/if}
</div>
