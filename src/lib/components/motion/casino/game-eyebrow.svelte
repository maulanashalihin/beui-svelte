<script lang="ts" module>
	import { PRIMARY_TEXT } from './game-parts.svelte';

	export type GameEyebrowKind = 'idle' | 'live' | 'won' | 'lost';

	export interface GameEyebrowProps {
		/** The label text, e.g. "In flight". */
		label: string;
		/** `live` shows the dot; `won` and `lost` show a check or cross and tint the label. Named `eyebrowState` (not `state`) per Svelte port convention. */
		eyebrowState: GameEyebrowKind;
		/** Fade the icon in instead of popping it. */
		reduce: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Check, X } from 'lucide-svelte';
	import { cn } from '../../../utils';

	let { label, eyebrowState, reduce, class: className }: GameEyebrowProps = $props();

	const iconKind = $derived(eyebrowState === 'idle' ? null : eyebrowState);
</script>

<p
	class={cn(
		'flex h-4 min-w-0 max-w-full items-center gap-1.5 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-150',
		eyebrowState === 'lost'
			? 'text-rose-700 dark:text-rose-400'
			: eyebrowState === 'won'
				? PRIMARY_TEXT
				: 'text-muted-foreground',
		className
	)}
>
	{#if iconKind}
		{#key iconKind}
			<span
				aria-hidden="true"
				class={cn(
					'grid size-3.5 shrink-0 place-items-center',
					reduce ? 'beui-eyebrow-fade' : 'beui-eyebrow-pop'
				)}
			>
				{#if iconKind === 'live'}
					<span class="size-1.5 rounded-full bg-primary"></span>
				{:else if iconKind === 'won'}
					<Check class="size-3.5" strokeWidth={3} />
				{:else}
					<X class="size-3.5" strokeWidth={3} />
				{/if}
			</span>
		{/key}
	{/if}
	<!-- Longer translations truncate on one line instead of wrapping out of the 16px row. -->
	<span class="min-w-0 truncate">{label}</span>
</p>

<style>
	.beui-eyebrow-pop {
		animation: beui-eyebrow-pop 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.beui-eyebrow-fade {
		animation: beui-eyebrow-fade 0.15s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-eyebrow-pop {
		from {
			opacity: 0;
			transform: scale(0.25);
			filter: blur(4px);
		}
		to {
			opacity: 1;
			transform: none;
			filter: blur(0);
		}
	}
	@keyframes beui-eyebrow-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
</style>
