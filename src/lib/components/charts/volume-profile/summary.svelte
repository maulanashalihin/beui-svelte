<script lang="ts" module>
	export interface VolumeProfileSummaryProps {
		/** Classes merged onto the summary list. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { getVolumeProfile } from './context.svelte';

	let { class: className }: VolumeProfileSummaryProps = $props();

	const ctx = getVolumeProfile('VolumeProfileSummary');
</script>

{#if ctx.rows.length}
	<dl
		class={cn(
			'grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-4 text-xs sm:grid-cols-3',
			className
		)}
	>
		<div class="space-y-1.5">
			<dt class="text-muted-foreground">{ctx.t('totalVolume')}</dt>
			<dd class="font-mono font-medium tabular-nums">
				{ctx.t('amount', { volume: ctx.formatVolume(ctx.totalVolume), unit: ctx.unit })}
			</dd>
		</div>
		<div class="space-y-1.5">
			<dt class="flex items-center gap-1.5 text-muted-foreground">
				<span
					aria-hidden="true"
					class="size-1.5 rounded-full"
					style="background-color: {ctx.pocColor}"
				></span>
				{ctx.t('poc')}
			</dt>
			<dd class="font-mono font-medium tabular-nums">
				{ctx.poc ? ctx.formatPrice(ctx.poc.price) : '–'}
			</dd>
		</div>
		{#if ctx.valueArea}
			<div class="col-span-2 space-y-1.5 sm:col-span-1">
				<dt class="flex items-center gap-1.5 text-muted-foreground">
					<span
						aria-hidden="true"
						class="size-1.5 rounded-full"
						style="background-color: {ctx.color}"
					></span>
					{ctx.t('valueArea', { target: Math.round(ctx.valueArea.target * 100) })}
				</dt>
				<dd class="font-mono font-medium tabular-nums">
					{ctx.formatPrice(ctx.valueArea.priceLow)} – {ctx.formatPrice(ctx.valueArea.priceHigh)}
				</dd>
				<dd class="text-muted-foreground">
					{ctx.t('shareOfVolume', { share: `${(ctx.valueArea.share * 100).toFixed(1)}%` })}
				</dd>
			</div>
		{/if}
	</dl>
{/if}
